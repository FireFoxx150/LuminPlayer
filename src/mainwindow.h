#pragma once

#include <optional>

#include <QColor>
#include <QMainWindow>
#include <QPoint>
#include <QStringList>
#include <QVector>

#include "player.h"

class QDockWidget;
class QEvent;
class QFrame;
class QLabel;
class QListWidget;
class QSlider;
class QTimer;
class QToolButton;
class QWidget;

class TestMainWindow;
class BufferBar;
class QActionGroup;
class QAction;
class MprisService;

class MainWindow : public QMainWindow {
    Q_OBJECT
    friend class TestMainWindow; // tests read the player state
public:
    explicit MainWindow(QWidget *parent = nullptr);

    // Replace the playlist with these files and start the first one.
    void openFiles(const QStringList &paths);

protected:
    void closeEvent(QCloseEvent *event) override;
    void dragEnterEvent(QDragEnterEvent *event) override;
    void dropEvent(QDropEvent *event) override;
    void resizeEvent(QResizeEvent *event) override;
    bool eventFilter(QObject *watched, QEvent *event) override;

private:
    void buildMenus();
    void buildControls();
    void playIndex(int index);
    void rememberCurrent();
    void togglePause();
    void stopPlayback();
    void nextTrack();
    void previousTrack();
    void seekBy(double seconds);
    void adjustVolume(int delta);
    void toggleMute();
    void toggleFullscreen();
    void updatePlayButton(bool paused);
    void updateTime(double position);
    void updateVolumeButton();
    void applyTheme(int index);
    void updateList();
    void updateMpris();
    void probeNextLength();
    void updateBuffer();
    void showControls();
    void hideControls();
    void pollPointer();
    void showVolumePopup();
    void scheduleVolumeHide();
    void showSeekTooltip(const QPoint &local);
    bool pointerOverControls() const;
    static QString formatTime(double seconds);

    Player player_;
    QWidget *video_ = nullptr;
    QWidget *controlBar_ = nullptr;
    QLabel *hint_ = nullptr;
    QSlider *seek_ = nullptr;
    QLabel *time_ = nullptr;
    QToolButton *playButton_ = nullptr;
    QToolButton *volumeButton_ = nullptr;
    QFrame *volumePopup_ = nullptr;
    QSlider *volume_ = nullptr;
    QListWidget *list_ = nullptr;
    QDockWidget *dock_ = nullptr;

    QTimer *idleTimer_ = nullptr;   // hides the controls after a pause in movement
    QTimer *pointerTimer_ = nullptr; // watches the pointer, since mpv's child window hides mouse events
    QTimer *volumeHideTimer_ = nullptr;
    QAction *loopAction_ = nullptr; // Playback > Loop File
    QActionGroup *themeGroup_ = nullptr; // View > Theme
    QColor iconInk_{232, 232, 232};
    BufferBar *buffer_ = nullptr;   // buffered range, drawn over the seek track
    double bufferedAhead_ = 0;      // seconds loaded past the playhead
    QPoint lastCursor_;

    QStringList playlist_;
    QVector<double> lengths_; // seconds per track, 0 until the track has been opened
    int current_ = -1;
    bool stopped_ = true;      // true after Stop, until a file is opened
    MprisService *mpris_ = nullptr;
    std::optional<double> pendingResume_;
    double duration_ = 0;
    bool seekDragging_ = false;
    int volumeLevel_ = 100;
    bool muted_ = false;
};
