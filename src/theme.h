#pragma once

#include <QString>

// One colour set per theme. The three built in come from the "Redesign" frames of the
// Lumin Player - UI Starter Figma file. Where a frame gives no colour for a role, the
// nearest colour from that frame is used, so those roles are derived rather than exact.
struct Theme {
    const char *name;
    const char *window;         // menus, playlist and window background
    const char *text;           // text on the window
    const char *muted;          // time readout, on the control bar
    const char *hint;           // empty-state hint, over the black video area
    const char *bar;            // control bar and playlist title
    const char *barBorder;      // top edge of the control bar
    const char *barHover;       // transport button hover
    const char *barPressed;     // transport button pressed
    const char *buffer;         // buffered range on the seek track
    const char *track;          // seek and volume tracks
    const char *accent;         // slider handles
    const char *fill;           // played part of the seek and volume tracks
    const char *menuSelected;   // selected menu item and playlist row
    const char *selectedText;   // selected playlist row text
    const char *menuBorder;
    const char *popup;          // volume popup
    const char *popupBorder;
    const char *icon;           // transport and volume glyphs
};

inline constexpr Theme kThemes[] = {
    // Onyx Cinema: the original dark look, from "Redesign 01".
    {"Onyx Cinema", "#141414", "#e8e8e8", "#b0b0b0", "#9a9a9a", "#161616", "#262626", "#2a2a2a", "#333333",
     "#9a9a9a", "#6a6a6a", "#f4a23a", "#ffd08a", "#2a2a2a", "#f4a23a", "#2a2a2a", "#1c1c1c", "#333333", "#e8e8e8"},
    // Paper Frame: cream window, deep green control bar and coral accents, from "Redesign 02".
    {"Paper Frame", "#f0ece2", "#173d37", "#c8d4b2", "#c8d4b2", "#173d37", "#f18a6b", "#28564f", "#35695f",
     "#9ab3ac", "#6b8a83", "#f18a6b", "#f8f4ea", "#e2dccd", "#173d37", "#d6cfbd", "#173d37", "#d6cfbd", "#f8f4ea"},
    // Signal Console: deep indigo with lime accents, from "Redesign 03".
    {"Signal Console", "#15172a", "#f0f0f8", "#c2c2d6", "#a6a6c0", "#1e2038", "#45445f", "#302c50", "#3d3868",
     "#9d9bc0", "#6e6c92", "#c6f36a", "#c6f36a", "#302c50", "#c6f36a", "#302c50", "#211d39", "#45445f", "#f0f0f8"},
};

// The application stylesheet for a theme. {name} tokens are replaced with the theme's colours.
inline QString styleSheetFor(const Theme &theme) {
    QString sheet = QStringLiteral(R"(
QMainWindow, QMenuBar, QMenu, QDockWidget, QListWidget { background: {window}; color: {text}; }
QMenuBar::item:selected, QMenu::item:selected { background: {menuSelected}; }
QMenu { border: 1px solid {menuBorder}; }
QMenu::item { padding: 6px 24px 6px 16px; }
QDockWidget::title { background: {bar}; color: {icon}; padding: 6px; }

QWidget#controlBar { background: {bar}; border-top: 1px solid {barBorder}; }
QWidget#controlBar QToolButton { border: none; border-radius: 6px; padding: 4px; background: transparent; }
QWidget#controlBar QToolButton:hover { background: {barHover}; }
QWidget#controlBar QToolButton:pressed { background: {barPressed}; }
QLabel#timeLabel { color: {muted}; }

QSlider::groove:horizontal { height: 4px; background: {track}; border-radius: 2px; }
QSlider::sub-page:horizontal { background: {fill}; border-radius: 2px; }
QSlider::handle:horizontal { background: {accent}; width: 12px; height: 12px; margin: -4px 0; border-radius: 6px; }
QSlider#seek:hover::groove:horizontal { height: 6px; }
QSlider#seek:hover::handle:horizontal { width: 14px; height: 14px; margin: -5px 0; border-radius: 7px; }

QSlider::groove:vertical { width: 4px; background: {track}; border-radius: 2px; }
QSlider::sub-page:vertical { background: {track}; border-radius: 2px; }
QSlider::add-page:vertical { background: {fill}; border-radius: 2px; }
QSlider::handle:vertical { background: {accent}; width: 12px; height: 12px; margin: 0 -4px; border-radius: 6px; }

QFrame#volumePopup { background: {popup}; border: 1px solid {popupBorder}; border-radius: 8px; }
QLabel#emptyHint { color: {hint}; font-size: 14px; background: transparent; }

QListWidget { font-size: 13px; }
QListWidget::item { padding: 4px 6px; }
QListWidget::item:selected { background: {menuSelected}; color: {selectedText}; }
)");
    const auto put = [&sheet](const char *key, const char *value) {
        sheet.replace(QStringLiteral("{%1}").arg(QLatin1String(key)), QLatin1String(value));
    };
    put("window", theme.window);
    put("text", theme.text);
    put("muted", theme.muted);
    put("hint", theme.hint);
    put("bar", theme.bar);
    put("barBorder", theme.barBorder);
    put("barHover", theme.barHover);
    put("barPressed", theme.barPressed);
    put("track", theme.track);
    put("accent", theme.accent);
    put("fill", theme.fill);
    put("menuSelected", theme.menuSelected);
    put("selectedText", theme.selectedText);
    put("menuBorder", theme.menuBorder);
    put("popup", theme.popup);
    put("popupBorder", theme.popupBorder);
    put("icon", theme.icon);
    return sheet;
}
