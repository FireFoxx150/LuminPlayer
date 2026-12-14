#include "player.h"

#include <clocale>

#include <mpv/client.h>

#include <QByteArray>
#include <QMetaObject>

Player::Player(QObject *parent) : QObject(parent) {}

// Options for every handle that opens user-chosen files: local files only, and no playlist or yt-dlp expansion.
static void restrictToLocalFiles(mpv_handle *handle) {
    mpv_set_option_string(handle, "protocol-list", "file");
    mpv_set_option_string(handle, "load-unsafe-playlists", "no");
    mpv_set_option_string(handle, "ytdl", "no");
}

Player::~Player() {
    if (mpv_) {
        mpv_set_wakeup_callback(mpv_, nullptr, nullptr);
        mpv_terminate_destroy(mpv_);
    }
}

bool Player::attach(qulonglong windowId) {
    // mpv parses numbers with the C locale; Qt sets the user locale at startup.
    std::setlocale(LC_NUMERIC, "C");
    mpv_ = mpv_create();
    if (!mpv_)
        return false;

    // Qt owns the keyboard and mouse; mpv only draws into the window.
    mpv_set_option_string(mpv_, "wid", QByteArray::number(windowId).constData());
    mpv_set_option_string(mpv_, "input-default-bindings", "no");
    mpv_set_option_string(mpv_, "input-vo-keyboard", "no");
    mpv_set_option_string(mpv_, "input-cursor", "no");
    mpv_set_option_string(mpv_, "cursor-autohide", "no"); // keep the pointer visible over the video
    mpv_set_option_string(mpv_, "osc", "no");
    mpv_set_option_string(mpv_, "terminal", "no");
    mpv_set_option_string(mpv_, "idle", "yes");
    mpv_set_option_string(mpv_, "keep-open", "yes");
    mpv_set_option_string(mpv_, "audio-display", "embedded-first");
    // Limit mpv to local files and stop it loading unsafe playlist entries. This does not stop a local
    // playlist's http entries from being fetched: tested with mpv 0.37 and ffmpeg 6.1, see the audit notes.
    restrictToLocalFiles(mpv_);

    if (mpv_initialize(mpv_) < 0)
        return false;

    mpv_observe_property(mpv_, 0, "time-pos", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv_, 0, "duration", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv_, 0, "pause", MPV_FORMAT_FLAG);
    mpv_observe_property(mpv_, 0, "demuxer-cache-time", MPV_FORMAT_DOUBLE);

    // mpv calls this from its own thread; hop to the Qt thread before reading events.
    mpv_set_wakeup_callback(mpv_, [](void *ctx) {
        QMetaObject::invokeMethod(static_cast<Player *>(ctx),
                                  [ctx] { static_cast<Player *>(ctx)->handleEvents(); },
                                  Qt::QueuedConnection);
    }, this);
    return true;
}

void Player::command(const QList<QByteArray> &args) {
    if (!mpv_)
        return;
    std::vector<const char *> argv;
    for (const QByteArray &a : args)
        argv.push_back(a.constData());
    argv.push_back(nullptr);
    mpv_command_async(mpv_, 0, argv.data());
}

void Player::open(const QString &path) {
    command({"loadfile", path.toUtf8()});
}

void Player::stop() {
    command({"stop"});
}

void Player::setPaused(bool paused) {
    if (!mpv_)
        return;
    int flag = paused ? 1 : 0;
    mpv_set_property_async(mpv_, 0, "pause", MPV_FORMAT_FLAG, &flag);
}

void Player::seek(double seconds) {
    command({"seek", QByteArray::number(seconds, 'f', 3), "absolute"});
}

void Player::seekBy(double seconds) {
    command({"seek", QByteArray::number(seconds, 'f', 3), "relative"});
}

void Player::setVolume(int percent) {
    if (!mpv_)
        return;
    double v = percent;
    mpv_set_property_async(mpv_, 0, "volume", MPV_FORMAT_DOUBLE, &v);
}

void Player::setMuted(bool muted) {
    if (!mpv_)
        return;
    int flag = muted ? 1 : 0;
    mpv_set_property_async(mpv_, 0, "mute", MPV_FORMAT_FLAG, &flag);
}

void Player::setLoop(bool loop) {
    if (!mpv_)
        return;
    const char *value = loop ? "inf" : "no";
    mpv_set_property_string(mpv_, "loop-file", value);
}

void Player::setFullscreen(bool fullscreen) {
    Q_UNUSED(fullscreen);
    // Window fullscreen is handled by the main window; mpv only needs the video widget resized.
}

void Player::handleEvents() {
    while (mpv_) {
        mpv_event *ev = mpv_wait_event(mpv_, 0);
        if (ev->event_id == MPV_EVENT_NONE)
            break;

        if (ev->event_id == MPV_EVENT_PROPERTY_CHANGE) {
            auto *p = static_cast<mpv_event_property *>(ev->data);
            const QByteArray name = p->name;
            if (name == "time-pos" && p->format == MPV_FORMAT_DOUBLE && p->data) {
                position_ = *static_cast<double *>(p->data);
                emit positionChanged(position_);
            } else if (name == "duration" && p->format == MPV_FORMAT_DOUBLE && p->data) {
                duration_ = *static_cast<double *>(p->data);
                emit durationChanged(duration_);
            } else if (name == "demuxer-cache-time" && p->format == MPV_FORMAT_DOUBLE && p->data) {
                emit bufferedChanged(*static_cast<double *>(p->data));
            } else if (name == "pause" && p->format == MPV_FORMAT_FLAG && p->data) {
                paused_ = *static_cast<int *>(p->data) != 0;
                emit pausedChanged(paused_);
            }
        } else if (ev->event_id == MPV_EVENT_END_FILE) {
            auto *e = static_cast<mpv_event_end_file *>(ev->data);
            emit fileEnded(e->reason == MPV_END_FILE_REASON_EOF);
        }
    }
}

double Player::probeDuration(const QString &path) {
    std::setlocale(LC_NUMERIC, "C");
    mpv_handle *probe = mpv_create();
    if (!probe)
        return 0;
    // No video or audio output: this only opens the file and reads its length.
    mpv_set_option_string(probe, "vo", "null");
    mpv_set_option_string(probe, "ao", "null");
    mpv_set_option_string(probe, "pause", "yes");
    mpv_set_option_string(probe, "terminal", "no");
    mpv_set_option_string(probe, "msg-level", "all=no");
    restrictToLocalFiles(probe);

    double seconds = 0;
    if (mpv_initialize(probe) >= 0) {
        const QByteArray file = path.toUtf8();
        const char *args[] = {"loadfile", file.constData(), nullptr};
        mpv_command(probe, args);
        // Wait up to about two seconds for the file to open.
        for (int i = 0; i < 20; ++i) {
            mpv_event *ev = mpv_wait_event(probe, 0.1);
            if (ev->event_id == MPV_EVENT_FILE_LOADED) {
                mpv_get_property(probe, "duration", MPV_FORMAT_DOUBLE, &seconds);
                break;
            }
            if (ev->event_id == MPV_EVENT_END_FILE)
                break;
        }
    }
    mpv_terminate_destroy(probe);
    return seconds;
}
