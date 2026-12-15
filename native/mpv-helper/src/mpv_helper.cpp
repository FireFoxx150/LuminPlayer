// mpv helper process for the Electron app.
//
// Runs libmpv in its own process, so mpv's ffmpeg never shares memory with Electron's.
//   usage: mpv_helper <width> <height>   (frames are scaled and letterboxed to this size)
//   stdin  (one command per line): load <path> | play | pause | seek <seconds> | rate <x>
//                                  volume <0-200> | mute <0|1> | quit
//   stdout: raw RGBA frames, width*height*4 bytes each, written when mpv has a new picture.
//   stderr: one line per event: "EVT {json}" (time-pos, duration, pause, volume, mute, speed,
//           file-loaded, end-file, ready) and "LOG ..." for diagnostics.
#include <mpv/client.h>
#include <mpv/render.h>

#include <chrono>
#include <clocale>
#include <condition_variable>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <iostream>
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

void Observe(mpv_handle *mpv) {
    mpv_observe_property(mpv, 0, "time-pos", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "duration", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "pause", MPV_FORMAT_FLAG);
    mpv_observe_property(mpv, 0, "volume", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "mute", MPV_FORMAT_FLAG);
    mpv_observe_property(mpv, 0, "speed", MPV_FORMAT_DOUBLE);
    mpv_observe_property(mpv, 0, "width", MPV_FORMAT_INT64);
    mpv_observe_property(mpv, 0, "height", MPV_FORMAT_INT64);
}

void HandleEvents(mpv_handle *mpv) {
    for (;;) {
        mpv_event *ev = mpv_wait_event(mpv, 0);
        if (ev->event_id == MPV_EVENT_NONE) break;
        if (ev->event_id == MPV_EVENT_FILE_LOADED) {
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

// Returns false when the helper should exit.
bool RunCommand(mpv_handle *mpv, const std::string &line) {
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
    } else {
        std::fprintf(stderr, "LOG unknown command: %s\n", line.c_str());
    }
    return true;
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

    std::thread(ReadCommands).detach();
    Event("{\"event\":\"ready\"}");

    std::vector<unsigned char> pixels(static_cast<size_t>(width) * height * 4);
    const size_t stride = static_cast<size_t>(width) * 4;
    bool running = true;
    while (running) {
        std::deque<std::string> commands;
        {
            std::lock_guard<std::mutex> lock(g_mutex);
            commands.swap(g_commands);
        }
        for (const std::string &line : commands) {
            if (!RunCommand(mpv, line)) {
                running = false;
                break;
            }
        }
        HandleEvents(mpv);

        if (mpv_render_context_update(render) & MPV_RENDER_UPDATE_FRAME) {
            int size[2] = {width, height};
            char format[] = "rgb0";
            mpv_render_param params[] = {
                {MPV_RENDER_PARAM_SW_SIZE, size},
                {MPV_RENDER_PARAM_SW_FORMAT, format},
                {MPV_RENDER_PARAM_SW_STRIDE, const_cast<size_t *>(&stride)},
                {MPV_RENDER_PARAM_SW_POINTER, pixels.data()},
                {MPV_RENDER_PARAM_INVALID, nullptr},
            };
            if (mpv_render_context_render(render, params) == 0) {
                // rgb0 leaves the fourth byte at 0; set it opaque so the page shows the picture.
                for (size_t i = 3; i < pixels.size(); i += 4) pixels[i] = 255;
                std::fwrite(pixels.data(), 1, pixels.size(), stdout);
                std::fflush(stdout);
            }
        } else {
            std::this_thread::sleep_for(std::chrono::milliseconds(4));
        }
    }

    mpv_render_context_free(render);
    mpv_terminate_destroy(mpv);
    return 0;
}
