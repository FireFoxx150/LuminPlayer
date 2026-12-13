// Thin wrapper around libmpv. Embeds video into a Qt widget and reports state as Qt signals.
#pragma once

#include <QObject>

struct mpv_handle;

class Player : public QObject {
    Q_OBJECT
public:
    explicit Player(QObject *parent = nullptr);
    ~Player() override;

    // Attach mpv to a native window (X11). Returns false if mpv fails to start.
    bool attach(qulonglong windowId);

    void open(const QString &path);
    void stop();
    void setPaused(bool paused);
    void seek(double seconds);            // absolute position
    void seekBy(double seconds);          // relative
    void setVolume(int percent);          // 0..130
    void setMuted(bool muted);
    void setLoop(bool loop);              // repeat the current file forever
    void setFullscreen(bool fullscreen);

    // Length of a file in seconds, read without a window. Returns 0 if it cannot be opened.
    static double probeDuration(const QString &path);

    double position() const { return position_; }
    double duration() const { return duration_; }
    bool paused() const { return paused_; }

signals:
    void positionChanged(double seconds);
    void durationChanged(double seconds);
    void pausedChanged(bool paused);
    void fileEnded(bool naturalEnd);      // true when the file played to its end
    void bufferedChanged(double secondsAhead); // how far mpv has loaded past the playhead

private:
    void handleEvents();
    void command(const QList<QByteArray> &args);

    mpv_handle *mpv_ = nullptr;
    double position_ = 0;
    double duration_ = 0;
    bool paused_ = true;
};
