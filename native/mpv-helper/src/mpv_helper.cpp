// mpv helper process for the Electron app.
//
// Runs libmpv in its own process, so mpv's ffmpeg never shares memory with Electron's.
//   usage: mpv_helper <width> <height>   (frames are scaled and letterboxed to this size)
//   stdin  (one command per line):
//     load <path>                      play | pause                      size <width> <height>
//     seek <seconds>                   rate <x>          volume <0-200>        mute <0|1>
//     audio <g0..g9> <preamp> <bass 0|1> <pan>          equalizer, preamp, bass boost, balance
//     visualizer <off|bars|wave|spectrum> <amber|cyber|emerald|ice>   (audio-only files)
//     effects <brightness> <contrast> <saturation> <hue> <invert> <sepia> <grayscale> <blur> <flipH 0|1>
//     aspect <ratio or 0 for auto> <fill 0|1>
//     track <audio|sub> <id or no>      pick an embedded audio or subtitle track
//     quit
//   Filter graphs are built here from numbers and fixed names only. The renderer never sends
//   filter text, because ffmpeg filters such as amovie can read arbitrary files.
//   stdout: frames, written when mpv has a new picture. Each frame is a header of two little-endian
//           uint32 values (width, height) followed by width*height*4 bytes of RGBA.
//   stderr: one line per event: "EVT {json}", and "LOG ..." for diagnostics. The track list is
//           sent as a "tracks" event whenever it or the selected track changes. Chapters are sent
//           as a "chapters" event when the file's chapter list changes.
#include <mpv/client.h>
#include <mpv/render.h>

#include <algorithm>
#include <chrono>
#include <clocale>
#include <cmath>
#include <condition_variable>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <iostream>
#include <iomanip>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

namespace {

std::mutex g_mutex;
std::deque<std::string> g_commands;

void ReadCommands() {
    std::string line;
    while (std::getline(std::cin, line)) {
        std::lock_guard<std::mutex> lock(g_mutex);
        g_commands.push_back(line);
    }
    std::lock_guard<std::mutex> lock(g_mutex);
    g_commands.push_back("quit");  // stdin closed: the parent is gone
}

void Event(const std::string &json) {
    std::fprintf(stderr, "EVT %s\n", json.c_str());
    std::fflush(stderr);
}

void Log(const std::string &text) {
    std::fprintf(stderr, "LOG %s\n", text.c_str());
    std::fflush(stderr);
}

void Observe(mpv_handle *mpv) {
    mpv_observe_property(mpv, 0, "time-pos", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "duration", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "pause", MPV_FORMAT_FLAG);
    mpv_observe_property(mpv, 0, "volume", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "mute", MPV_FORMAT_FLAG);
    mpv_observe_property(mpv, 0, "speed", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "width", MPV_FORMAT_INT64);
    mpv_observe_property(mpv, 0, "height", MPV_FORMAT_INT64);
    mpv_observe_property(mpv, 0, "track-list/count", MPV_FORMAT_INT64);
    mpv_observe_property(mpv, 0, "aid", MPV_FORMAT_STRING);
    mpv_observe_property(mpv, 0, "sid", MPV_FORMAT_STRING);
    mpv_observe_property(mpv, 0, "chapter-list/count", MPV_FORMAT_INT64);
}

// Current value of an mpv property as text, or "" when it is not set.
std::string Prop(mpv_handle *mpv, const std::string &name) {
    char *value = mpv_get_property_string(mpv, name.c_str());
    std::string out = value ? value : "";
    mpv_free(value);
    return out;
}

// Quoted JSON string. Control characters become spaces, so the event stays one line.
std::string Quote(const std::string &text) {
    std::string out = "\"";
    for (char c : text) {
        if (c == '"' || c == '\\') out += '\\';
        out += static_cast<unsigned char>(c) < 0x20 ? ' ' : c;
    }
    return out + "\"";
}

void EmitTracks(mpv_handle *mpv) {
    const int count = std::atoi(Prop(mpv, "track-list/count").c_str());
    std::ostringstream out;
    out << "{\"event\":\"tracks\",\"aid\":" << Quote(Prop(mpv, "aid"))
        << ",\"sid\":" << Quote(Prop(mpv, "sid")) << ",\"list\":[";
    for (int i = 0; i < count; i++) {
        const std::string base = "track-list/" + std::to_string(i) + "/";
        if (i) out << ",";
        out << "{\"id\":" << std::atoi(Prop(mpv, base + "id").c_str())
            << ",\"type\":" << Quote(Prop(mpv, base + "type"))
            << ",\"lang\":" << Quote(Prop(mpv, base + "lang"))
            << ",\"title\":" << Quote(Prop(mpv, base + "title"))
            << ",\"codec\":" << Quote(Prop(mpv, base + "codec"))
            << ",\"external\":" << (Prop(mpv, base + "external") == "yes" ? "true" : "false") << "}";
    }
    out << "]}";
    Event(out.str());
}

// The file's chapters, as a "chapters" event with start times in seconds.
void EmitChapters(mpv_handle *mpv) {
    const int count = std::atoi(Prop(mpv, "chapter-list/count").c_str());
    std::ostringstream out;
    out << "{\"event\":\"chapters\",\"list\":[";
    for (int i = 0; i < count; i++) {
        const std::string base = "chapter-list/" + std::to_string(i) + "/";
        if (i) out << ",";
        out << "{\"time\":" << std::fixed << std::setprecision(4) << std::atof(Prop(mpv, base + "time").c_str())
            << ",\"title\":" << Quote(Prop(mpv, base + "title")) << "}";
    }
    out << "]}";
    Event(out.str());
}

void HandleEvents(mpv_handle *mpv, void (*on_file_loaded)(mpv_handle *)) {
    for (;;) {
        mpv_event *ev = mpv_wait_event(mpv, 0);
        if (ev->event_id == MPV_EVENT_NONE) break;
        if (ev->event_id == MPV_EVENT_FILE_LOADED) {
            on_file_loaded(mpv);
            Event("{\"event\":\"file-loaded\"}");
        } else if (ev->event_id == MPV_EVENT_END_FILE) {
            const mpv_event_end_file *end = static_cast<mpv_event_end_file *>(ev->data);
            const char *reason = "unknown";
            if (end) {
                switch (end->reason) {
                    case MPV_END_FILE_REASON_EOF: reason = "eof"; break;
                    case MPV_END_FILE_REASON_STOP: reason = "stop"; break;
                    case MPV_END_FILE_REASON_QUIT: reason = "quit"; break;
                    case MPV_END_FILE_REASON_ERROR: reason = "error"; break;
                    case MPV_END_FILE_REASON_REDIRECT: reason = "redirect"; break;
                    default: break;
                }
            }
            Event(std::string("{\"event\":\"end-file\",\"reason\":\"") + reason + "\"}");
        } else if (ev->event_id == MPV_EVENT_PROPERTY_CHANGE) {
            mpv_event_property *p = static_cast<mpv_event_property *>(ev->data);
            const std::string name = p->name;
            if (name == "track-list/count" || name == "aid" || name == "sid") {
                EmitTracks(mpv);
                continue;
            }
            if (name == "chapter-list/count") {
                EmitChapters(mpv);
                continue;
            }
            if (!p->data) continue;
            std::ostringstream out;
            out << "{\"event\":\"" << p->name << "\",\"value\":";
            if (p->format == MPV_FORMAT_DOUBLE) out << *static_cast<double *>(p->data);
            else if (p->format == MPV_FORMAT_FLAG) out << (*static_cast<int *>(p->data) ? "true" : "false");
            else if (p->format == MPV_FORMAT_INT64) out << *static_cast<int64_t *>(p->data);
            else continue;
            out << "}";
            Event(out.str());
        }
    }
}

// ---- Filter state: numbers and fixed names in, filter graphs out ----

const int kBandFrequencies[10] = {32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000};
const char *kThemeColors[][2] = {{"amber", "0xffb020"}, {"cyber", "0xff3cd0"}, {"emerald", "0x30e0a0"}, {"ice", "0x70d8ff"}};

struct Audio {
    double gains[10] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
    double preamp = 1.0;
    bool bass = false;
    double pan = 0.0;
};

struct Effects {
    double brightness = 100, contrast = 100, saturation = 100, hue = 0;
    double invert = 0, sepia = 0, grayscale = 0, blur = 0;
    bool flip = false;
};

struct Player {
    mpv_handle *mpv = nullptr;
    int width = 0, height = 0;
    // Zoom in crops the source around a focus point (0 to 1 on each axis); see CropChain.
    double zoomLevel = 0, focusX = 0.5, focusY = 0.5;
    std::vector<unsigned char> pixels;
    Audio audio;
    Effects effects;
    std::string visualizer = "off";
    std::string theme = "amber";
};

std::string Num(double value) {
    std::ostringstream out;
    out.setf(std::ios::fixed);
    out.precision(4);
    out << value;
    return out.str();
}

std::string Join(const std::vector<std::string> &items, const char *separator) {
    std::string out;
    for (const std::string &item : items) {
        if (!out.empty()) out += separator;
        out += item;
    }
    return out;
}

std::string LavfiChain(const std::vector<std::string> &filters) {
    return filters.empty() ? std::string() : "lavfi=[" + Join(filters, ",") + "]";
}

void SetProperty(mpv_handle *mpv, const char *name, const std::string &value) {
    int rc = mpv_set_property_string(mpv, name, value.c_str());
    if (rc < 0) Log(std::string("could not set ") + name + ": " + mpv_error_string(rc));
}

std::string AudioChain(const Audio &a) {
    std::vector<std::string> filters;
    for (int i = 0; i < 10; ++i) {
        if (std::fabs(a.gains[i]) < 0.01) continue;
        filters.push_back("equalizer=f=" + std::to_string(kBandFrequencies[i]) + ":width_type=o:width=1:g=" + Num(a.gains[i]));
    }
    if (a.bass) filters.push_back("bass=f=80:g=6");
    if (std::fabs(a.pan) > 0.001) {
        filters.push_back("aformat=channel_layouts=stereo");
        filters.push_back("stereotools=balance_out=" + Num(a.pan));
    }
    if (std::fabs(a.preamp - 1.0) > 0.001) filters.push_back("volume=" + Num(a.preamp));
    return LavfiChain(filters);
}

// Zoom in crops the source to 1/F of its size, starting at the focus point, so the picture can be
// dragged but never past its edges. Zoom out (below 100%) uses mpv's own zoom instead.
// The visible area is the window divided by the zoom, measured in source pixels, so the crop has the
// window's shape and fills it with no letterboxing. Expressions are quoted so their commas survive.
std::string CropChain(const Player &p) {
    if (p.zoomLevel <= 0) return "";
    const std::string w = std::to_string(p.width), h = std::to_string(p.height);
    const std::string fit = "min(" + w + "/iw," + h + "/ih)";
    const std::string zoom = Num(std::pow(2.0, p.zoomLevel));
    const std::string cw = "min(iw," + w + "/(" + zoom + "*" + fit + "))";
    const std::string ch = "min(ih," + h + "/(" + zoom + "*" + fit + "))";
    const std::string x = "(iw-" + cw + ")*" + Num(p.focusX);
    const std::string y = "(ih-" + ch + ")*" + Num(p.focusY);
    return "crop=w='trunc(" + cw + "/2)*2':h='trunc(" + ch + "/2)*2':x='trunc(" + x + "/2)*2':y='trunc(" + y + "/2)*2'";
}

std::string VideoChain(const Effects &e, const std::string &crop) {
    std::vector<std::string> filters;
    if (!crop.empty()) filters.push_back(crop);
    // CSS-style brightness and contrast, then invert, as one per-channel lookup.
    if (e.brightness != 100 || e.contrast != 100 || e.invert > 0) {
        double b = e.brightness / 100.0, c = e.contrast / 100.0, k = e.invert / 100.0;
        std::string expr = "((val*" + Num(b) + "-128)*" + Num(c) + "+128)*(1-2*" + Num(k) + ")+255*" + Num(k);
        filters.push_back("lutrgb=r=" + expr + ":g=" + expr + ":b=" + expr);
    }
    if (e.sepia > 0) {
        double s = e.sepia / 100.0;
        filters.push_back("colorchannelmixer=rr=" + Num(1 - s + 0.393 * s) + ":rg=" + Num(0.769 * s) + ":rb=" + Num(0.189 * s) +
                          ":gr=" + Num(0.349 * s) + ":gg=" + Num(1 - s + 0.686 * s) + ":gb=" + Num(0.168 * s) +
                          ":br=" + Num(0.272 * s) + ":bg=" + Num(0.534 * s) + ":bb=" + Num(1 - s + 0.131 * s));
    }
    if (e.hue != 0 || e.saturation != 100 || e.grayscale > 0) {
        double saturation = (e.saturation / 100.0) * (1 - e.grayscale / 100.0);
        filters.push_back("hue=h=" + Num(e.hue) + ":s=" + Num(saturation));
    }
    if (e.blur > 0) filters.push_back("gblur=sigma=" + Num(e.blur));
    if (e.flip) filters.push_back("hflip");
    return LavfiChain(filters);
}

std::string VisualizerGraph(const Player &p) {
    if (p.visualizer == "off") return "";
    std::string color = "0xffb020";
    for (auto &entry : kThemeColors) {
        if (p.theme == entry[0]) color = entry[1];
    }
    const std::string size = std::to_string(p.width) + "x" + std::to_string(p.height);
    if (p.visualizer == "bars") return "[aid1]asplit[ao][vis];[vis]showfreqs=s=" + size + ":mode=bar:fscale=log:colors=" + color + "|" + color + "[vo]";
    if (p.visualizer == "wave") return "[aid1]asplit[ao][vis];[vis]showwaves=s=" + size + ":mode=cline:colors=" + color + "[vo]";
    return "[aid1]asplit[ao][vis];[vis]showspectrum=s=" + size + ":mode=combined:color=intensity:scale=log:legend=0[vo]";
}

bool HasVideo(mpv_handle *mpv) {
    char *vid = mpv_get_property_string(mpv, "vid");
    bool present = vid && std::strcmp(vid, "no") != 0;
    mpv_free(vid);
    return present;
}

// The visualizer only replaces the picture for audio-only files; video keeps its own picture.
void ApplyVisualizer(const Player &p) {
    SetProperty(p.mpv, "lavfi-complex", HasVideo(p.mpv) ? std::string() : VisualizerGraph(p));
}

void ApplyAudio(const Player &p) { SetProperty(p.mpv, "af", AudioChain(p.audio)); }
void ApplyEffects(const Player &p) { SetProperty(p.mpv, "vf", VideoChain(p.effects, CropChain(p))); }

// Returns false when the helper should exit.
bool RunCommand(Player &p, const std::string &line) {
    mpv_handle *mpv = p.mpv;
    std::istringstream in(line);
    std::string verb;
    in >> verb;
    if (verb == "quit") return false;
    if (verb == "load") {
        std::string path;
        std::getline(in >> std::ws, path);
        const char *cmd[] = {"loadfile", path.c_str(), nullptr};
        mpv_command_async(mpv, 0, cmd);
    } else if (verb == "play") {
        mpv_set_property_string(mpv, "pause", "no");
    } else if (verb == "pause") {
        mpv_set_property_string(mpv, "pause", "yes");
    } else if (verb == "seek") {
        std::string seconds;
        in >> seconds;
        const char *cmd[] = {"seek", seconds.c_str(), "absolute", nullptr};
        mpv_command_async(mpv, 0, cmd);
    } else if (verb == "rate") {
        std::string rate;
        in >> rate;
        mpv_set_property_string(mpv, "speed", rate.c_str());
    } else if (verb == "volume") {
        std::string volume;
        in >> volume;
        mpv_set_property_string(mpv, "volume", volume.c_str());
    } else if (verb == "mute") {
        std::string mute;
        in >> mute;
        mpv_set_property_string(mpv, "mute", mute == "1" ? "yes" : "no");
    } else if (verb == "track") {
        std::string kind, id;
        in >> kind >> id;
        if (kind == "sub") {
            mpv_set_property_string(mpv, "sid", id.c_str());
        } else {
            mpv_set_property_string(mpv, "aid", id.c_str());
        }
    } else if (verb == "step") {
        // One video frame forward or back. mpv pauses playback when it steps.
        std::string direction;
        in >> direction;
        const char *cmd[] = {direction == "back" ? "frame-back-step" : "frame-step", nullptr};
        mpv_command_async(mpv, 0, cmd);
    } else if (verb == "zoom") {
        // Level is a log2 factor (0 = 100%, 1 = 200%). Focus x and y are 0 to 1 across the picture.
        double level = 0, fx = 0.5, fy = 0.5;
        in >> level >> fx >> fy;
        p.zoomLevel = level;
        p.focusX = std::clamp(fx, 0.0, 1.0);
        p.focusY = std::clamp(fy, 0.0, 1.0);
        mpv_set_property_string(mpv, "video-zoom", Num(std::min(level, 0.0)).c_str());
        ApplyEffects(p);
    } else if (verb == "size") {
        int w = 0, h = 0;
        in >> w >> h;
        if (!in || w < 160 || w > 3840 || h < 90 || h > 2160) {
            Log("bad size command");
            return true;
        }
        p.width = w;
        p.height = h;
        p.pixels.assign(static_cast<size_t>(w) * h * 4, 0);
        ApplyVisualizer(p);
    } else if (verb == "audio") {
        for (double &gain : p.audio.gains) in >> gain;
        in >> p.audio.preamp;
        int bass = 0;
        in >> bass >> p.audio.pan;
        if (!in) {
            Log("bad audio command");
            return true;
        }
        p.audio.bass = bass != 0;
        ApplyAudio(p);
    } else if (verb == "visualizer") {
        std::string mode, theme;
        in >> mode >> theme;
        if (mode != "off" && mode != "bars" && mode != "wave" && mode != "spectrum") {
            Log("unknown visualizer: " + mode);
            return true;
        }
        p.visualizer = mode;
        p.theme = theme;
        ApplyVisualizer(p);
    } else if (verb == "effects") {
        Effects &e = p.effects;
        int flip = 0;
        in >> e.brightness >> e.contrast >> e.saturation >> e.hue >> e.invert >> e.sepia >> e.grayscale >> e.blur >> flip;
        if (!in) {
            Log("bad effects command");
            return true;
        }
        e.flip = flip != 0;
        ApplyEffects(p);
    } else if (verb == "aspect") {
        double ratio = 0;
        int fill = 0;
        in >> ratio >> fill;
        if (!in || ratio < 0) {
            Log("bad aspect command");
            return true;
        }
        SetProperty(mpv, "video-aspect-override", ratio > 0 ? Num(ratio) : std::string("-1"));
        SetProperty(mpv, "panscan", fill ? "1" : "0");
    } else {
        Log("unknown command: " + line);
    }
    return true;
}

Player *g_player = nullptr;

void OnFileLoaded(mpv_handle *) {
    if (g_player) ApplyVisualizer(*g_player);
}

}  // namespace

int main(int argc, char **argv) {
    if (argc < 3) return 2;
    const int width = std::atoi(argv[1]);
    const int height = std::atoi(argv[2]);
    if (width <= 0 || height <= 0 || width > 3840 || height > 2160) return 2;

    std::setlocale(LC_NUMERIC, "C");
    mpv_handle *mpv = mpv_create();
    if (!mpv) return 3;
    mpv_set_option_string(mpv, "vo", "libmpv");
    mpv_set_option_string(mpv, "terminal", "no");
    mpv_set_option_string(mpv, "idle", "yes");
    mpv_set_option_string(mpv, "keep-open", "yes");
    // Files, streams and HLS. The renderer only loads what the user opened or typed.
    mpv_set_option_string(mpv, "protocol-list", "file,http,https,tcp,tls,crypto,data");
    mpv_set_option_string(mpv, "load-unsafe-playlists", "no");
    mpv_set_option_string(mpv, "ytdl", "no");
    mpv_set_option_string(mpv, "volume-max", "200");
    if (mpv_initialize(mpv) < 0) return 4;
    Observe(mpv);

    mpv_render_param init[] = {
        {MPV_RENDER_PARAM_API_TYPE, const_cast<char *>(MPV_RENDER_API_TYPE_SW)},
        {MPV_RENDER_PARAM_INVALID, nullptr},
    };
    mpv_render_context *render = nullptr;
    if (mpv_render_context_create(&render, mpv, init) < 0) return 5;

    Player player;
    player.mpv = mpv;
    player.width = width;
    player.height = height;
    g_player = &player;

    std::thread(ReadCommands).detach();
    Event("{\"event\":\"ready\"}");

    player.pixels.assign(static_cast<size_t>(width) * height * 4, 0);
    bool running = true;
    auto lastFrame = std::chrono::steady_clock::now();
    while (running) {
        std::deque<std::string> commands;
        {
            std::lock_guard<std::mutex> lock(g_mutex);
            commands.swap(g_commands);
        }
        for (const std::string &line : commands) {
            if (!RunCommand(player, line)) {
                running = false;
                break;
            }
        }
        HandleEvents(mpv, OnFileLoaded);

        // Frames are sent at most about 30 times a second. A visualizer can produce more, and each
        // frame is a full copy over the pipe; mpv keeps the newest picture until we ask for it.
        const auto now = std::chrono::steady_clock::now();
        const bool due = now - lastFrame >= std::chrono::milliseconds(33);
        if (due && (mpv_render_context_update(render) & MPV_RENDER_UPDATE_FRAME)) {
            lastFrame = now;
            const int frameWidth = player.width;
            const int frameHeight = player.height;
            const size_t stride = static_cast<size_t>(frameWidth) * 4;
            int size[2] = {frameWidth, frameHeight};
            char format[] = "rgb0";
            mpv_render_param params[] = {
                {MPV_RENDER_PARAM_SW_SIZE, size},
                {MPV_RENDER_PARAM_SW_FORMAT, format},
                {MPV_RENDER_PARAM_SW_STRIDE, const_cast<size_t *>(&stride)},
                {MPV_RENDER_PARAM_SW_POINTER, player.pixels.data()},
                {MPV_RENDER_PARAM_INVALID, nullptr},
            };
            if (mpv_render_context_render(render, params) == 0) {
                // rgb0 leaves the fourth byte at 0; set it opaque so the page shows the picture.
                for (size_t i = 3; i < player.pixels.size(); i += 4) player.pixels[i] = 255;
                const uint32_t header[2] = {static_cast<uint32_t>(frameWidth), static_cast<uint32_t>(frameHeight)};
                std::fwrite(header, sizeof(uint32_t), 2, stdout);
                std::fwrite(player.pixels.data(), 1, player.pixels.size(), stdout);
                std::fflush(stdout);
            }
        } else {
            std::this_thread::sleep_for(std::chrono::milliseconds(4));
        }
    }

    g_player = nullptr;
    mpv_render_context_free(render);
    mpv_terminate_destroy(mpv);
    return 0;
}
