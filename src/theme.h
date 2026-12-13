#pragma once

// Dark theme shared with the web app's look: near-black surfaces, one warm accent.
inline constexpr const char *kStyleSheet = R"(
QMainWindow, QMenuBar, QMenu, QDockWidget, QListWidget { background: #141414; color: #e8e8e8; }
QMenuBar::item:selected, QMenu::item:selected { background: #2a2a2a; }
QMenu { border: 1px solid #2a2a2a; }
QMenu::item { padding: 6px 24px 6px 16px; }
QDockWidget::title { background: #161616; padding: 6px; }

QWidget#controlBar { background: #161616; border-top: 1px solid #262626; }
QWidget#controlBar QToolButton { border: none; border-radius: 6px; padding: 4px; background: transparent; }
QWidget#controlBar QToolButton:hover { background: #2a2a2a; }
QWidget#controlBar QToolButton:pressed { background: #333333; }
QLabel#timeLabel { color: #b0b0b0; }

QSlider::groove:horizontal { height: 4px; background: #3a3a3a; border-radius: 2px; }
QSlider::sub-page:horizontal { background: #f4a23a; border-radius: 2px; }
QSlider::handle:horizontal { background: #f4a23a; width: 12px; height: 12px; margin: -4px 0; border-radius: 6px; }
QSlider#seek:hover::groove:horizontal { height: 6px; }
QSlider#seek:hover::handle:horizontal { width: 14px; height: 14px; margin: -5px 0; border-radius: 7px; }

QSlider::groove:vertical { width: 4px; background: #3a3a3a; border-radius: 2px; }
QSlider::sub-page:vertical { background: #3a3a3a; border-radius: 2px; }
QSlider::add-page:vertical { background: #f4a23a; border-radius: 2px; }
QSlider::handle:vertical { background: #f4a23a; width: 12px; height: 12px; margin: 0 -4px; border-radius: 6px; }

QFrame#volumePopup { background: #1c1c1c; border: 1px solid #333333; border-radius: 8px; }
QLabel#emptyHint { color: #9a9a9a; font-size: 14px; background: transparent; }

QListWidget { font-size: 13px; }
QListWidget::item { padding: 4px 6px; }
QListWidget::item:selected { background: #2a2a2a; color: #f4a23a; }
)";
