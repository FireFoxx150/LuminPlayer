#pragma once

#include <optional>

#include <QMainWindow>
#include <QStringList>

#include "player.h"

class QDockWidget;
class QLabel;
class QListWidget;
class QSlider;
class QToolButton;
class QWidget;

class TestMainWindow;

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
    void updateVolumeLabel();
    static QString formatTime(double seconds);

    Player player_;
    QWidget *video_ = nullptr;
    QSlider *seek_ = nullptr;
    QLabel *time_ = nullptr;
    QSlider *volume_ = nullptr;
    QToolButton *playButton_ = nullptr;
    QListWidget *list_ = nullptr;
    QDockWidget *dock_ = nullptr;

    QStringList playlist_;
    int current_ = -1;
    std::optional<double> pendingResume_;
    double duration_ = 0;
    bool seekDragging_ = false;
    int volumeLevel_ = 100;
    bool muted_ = false;
};
