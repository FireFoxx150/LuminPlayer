#include "mainwindow.h"

#include <QAction>
#include <QCloseEvent>
#include <QDockWidget>
#include <QDragEnterEvent>
#include <QDropEvent>
#include <QFileDialog>
#include <QFileInfo>
#include <QHBoxLayout>
#include <QLabel>
#include <QListWidget>
#include <QListWidgetItem>
#include <QMenu>
#include <QMenuBar>
#include <QStatusBar>
#include <cmath>
#include <QMimeData>
#include <QSettings>
#include <QSlider>
#include <QStyle>
#include <QToolButton>
#include <QVBoxLayout>

#include "resume.h"

namespace {
constexpr int kSeekSteps = 1000;     // seek slider resolution
constexpr double kShortSeek = 5;     // Left / Right
constexpr double kLongSeek = 30;     // Shift+Left / Shift+Right
constexpr int kMaxVolume = 130;
}

MainWindow::MainWindow(QWidget *parent) : QMainWindow(parent) {
    setWindowTitle("Lumin Player");
    setAcceptDrops(true);
    resize(960, 600);

    video_ = new QWidget(this);
    video_->setAttribute(Qt::WA_NativeWindow);
    video_->setStyleSheet("background: black;");

    buildControls();
    buildMenus();

    // The native window id must exist before mpv can draw into it.
    if (!player_.attach(static_cast<qulonglong>(video_->winId())))
        statusBar()->showMessage("Could not start the video engine (libmpv).");

    connect(&player_, &Player::positionChanged, this, &MainWindow::updateTime);
    connect(&player_, &Player::durationChanged, this, [this](double d) {
        duration_ = d;
        if (pendingResume_) {
            if (auto target = Resume::resumeTarget(pendingResume_, d))
                player_.seek(*target);
            pendingResume_.reset();
        }
    });
    connect(&player_, &Player::pausedChanged, this, [this](bool paused) {
        updatePlayButton(paused);
        if (paused)
            rememberCurrent();
    });
    connect(&player_, &Player::fileEnded, this, [this](bool naturalEnd) {
        if (naturalEnd) {
            Resume::remember(playlist_.value(current_), 0, 0); // finished: forget the place
            nextTrack();
        }
    });

    QSettings settings;
    volumeLevel_ = settings.value("volume", 100).toInt();
    volume_->setValue(volumeLevel_);
    restoreGeometry(settings.value("geometry").toByteArray());
}

void MainWindow::buildControls() {
    auto *bar = new QWidget(this);
    auto *row = new QHBoxLayout(bar);
    row->setContentsMargins(6, 4, 6, 4);

    auto *prev = new QToolButton(bar);
    prev->setIcon(style()->standardIcon(QStyle::SP_MediaSkipBackward));
    prev->setToolTip("Previous (PgUp)");
    connect(prev, &QToolButton::clicked, this, &MainWindow::previousTrack);

    playButton_ = new QToolButton(bar);
    playButton_->setToolTip("Play / Pause (Space)");
    connect(playButton_, &QToolButton::clicked, this, &MainWindow::togglePause);

    auto *stop = new QToolButton(bar);
    stop->setIcon(style()->standardIcon(QStyle::SP_MediaStop));
    stop->setToolTip("Stop");
    connect(stop, &QToolButton::clicked, this, &MainWindow::stopPlayback);

    auto *next = new QToolButton(bar);
    next->setIcon(style()->standardIcon(QStyle::SP_MediaSkipForward));
    next->setToolTip("Next (PgDn)");
    connect(next, &QToolButton::clicked, this, &MainWindow::nextTrack);

    seek_ = new QSlider(Qt::Horizontal, bar);
    seek_->setRange(0, kSeekSteps);
    seek_->setFocusPolicy(Qt::NoFocus); // arrow keys belong to the playback shortcuts
    connect(seek_, &QSlider::sliderPressed, this, [this] { seekDragging_ = true; });
    connect(seek_, &QSlider::sliderReleased, this, [this] {
        seekDragging_ = false;
        if (duration_ > 0)
            player_.seek(duration_ * seek_->value() / kSeekSteps);
    });

    time_ = new QLabel("00:00 / 00:00", bar);

    volume_ = new QSlider(Qt::Horizontal, bar);
    volume_->setRange(0, kMaxVolume);
    volume_->setFixedWidth(120);
    volume_->setFocusPolicy(Qt::NoFocus);
    connect(volume_, &QSlider::valueChanged, this, [this](int v) {
        volumeLevel_ = v;
        player_.setVolume(v);
        QSettings().setValue("volume", v);
    });

    row->addWidget(prev);
    row->addWidget(playButton_);
    row->addWidget(stop);
    row->addWidget(next);
    row->addWidget(seek_, 1);
    row->addWidget(time_);
    row->addWidget(volume_);

    // Video on top, controls underneath.
    auto *holder = new QWidget(this);
    auto *layout = new QVBoxLayout(holder);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->setSpacing(0);
    layout->addWidget(video_, 1);
    layout->addWidget(bar);
    setCentralWidget(holder);

    dock_ = new QDockWidget("Playlist", this);
    dock_->setObjectName("playlistDock");
    list_ = new QListWidget(dock_);
    dock_->setWidget(list_);
    addDockWidget(Qt::RightDockWidgetArea, dock_);
    dock_->hide();
    connect(list_, &QListWidget::itemDoubleClicked, this,
            [this](QListWidgetItem *item) { playIndex(list_->row(item)); });

    updatePlayButton(true);
}

void MainWindow::buildMenus() {
    auto *file = menuBar()->addMenu("&File");
    auto *open = file->addAction("&Open Files…");
    open->setShortcut(QKeySequence::Open);
    connect(open, &QAction::triggered, this, [this] {
        const QStringList files = QFileDialog::getOpenFileNames(this, "Open media", QString(),
                                                                "Media (*.mp4 *.mkv *.webm *.avi *.mov *.mp3 *.flac *.wav *.ogg *.m4a *.opus);;All files (*)");
        if (!files.isEmpty())
            openFiles(files);
    });
    file->addSeparator();
    auto *quit = file->addAction("&Quit");
    quit->setShortcut(QKeySequence::Quit);
    connect(quit, &QAction::triggered, this, &QWidget::close);

    auto *playback = menuBar()->addMenu("&Playback");
    auto addAction = [](QMenu *menu, const QString &text, const QKeySequence &key, auto slot, Qt::ShortcutContext ctx = Qt::WindowShortcut) {
        auto *a = menu->addAction(text);
        a->setShortcut(key);
        a->setShortcutContext(ctx);
        QObject::connect(a, &QAction::triggered, slot);
        return a;
    };
    addAction(playback, "Play / Pause", Qt::Key_Space, [this] { togglePause(); });
    addAction(playback, "Stop", Qt::Key_Period, [this] { stopPlayback(); });
    playback->addSeparator();
    addAction(playback, "Previous Track", Qt::Key_PageUp, [this] { previousTrack(); });
    addAction(playback, "Next Track", Qt::Key_PageDown, [this] { nextTrack(); });
    playback->addSeparator();
    addAction(playback, "Back 5 seconds", Qt::Key_Left, [this] { seekBy(-kShortSeek); });
    addAction(playback, "Forward 5 seconds", Qt::Key_Right, [this] { seekBy(kShortSeek); });
    addAction(playback, "Back 30 seconds", QKeySequence(Qt::SHIFT | Qt::Key_Left), [this] { seekBy(-kLongSeek); });
    addAction(playback, "Forward 30 seconds", QKeySequence(Qt::SHIFT | Qt::Key_Right), [this] { seekBy(kLongSeek); });

    auto *view = menuBar()->addMenu("&View");
    addAction(view, "Volume Up", Qt::Key_Up, [this] { adjustVolume(5); });
    addAction(view, "Volume Down", Qt::Key_Down, [this] { adjustVolume(-5); });
    addAction(view, "Mute", Qt::Key_M, [this] { toggleMute(); });
    addAction(view, "Fullscreen", Qt::Key_F, [this] { toggleFullscreen(); });
    addAction(view, "Fullscreen (Alt+Enter)", QKeySequence(Qt::ALT | Qt::Key_Return), [this] { toggleFullscreen(); });
    view->addSeparator();
    auto *playlistToggle = dock_->toggleViewAction();
    playlistToggle->setText("Playlist");
    playlistToggle->setShortcut(QKeySequence(Qt::CTRL | Qt::Key_7));
    view->addAction(playlistToggle);
}

void MainWindow::openFiles(const QStringList &paths) {
    if (paths.isEmpty())
        return;
    rememberCurrent();
    playlist_ = paths;
    list_->clear();
    for (const QString &p : paths)
        list_->addItem(QFileInfo(p).fileName());
    playIndex(0);
}

void MainWindow::playIndex(int index) {
    if (index < 0 || index >= playlist_.size())
        return;
    rememberCurrent();
    current_ = index;
    list_->setCurrentRow(index);
    const QString path = playlist_.at(index);
    pendingResume_ = Resume::savedPosition(path);
    player_.open(path);
    setWindowTitle(QFileInfo(path).fileName() + " — Lumin Player");
}

void MainWindow::rememberCurrent() {
    if (current_ < 0 || current_ >= playlist_.size())
        return;
    Resume::remember(playlist_.at(current_), player_.position(), duration_);
}

void MainWindow::togglePause() {
    player_.setPaused(!player_.paused());
}

void MainWindow::stopPlayback() {
    rememberCurrent();
    player_.stop();
}

void MainWindow::nextTrack() {
    if (current_ + 1 < playlist_.size())
        playIndex(current_ + 1);
}

void MainWindow::previousTrack() {
    if (player_.position() > 3 || current_ <= 0)
        player_.seek(0); // like most players: restart the file first
    else
        playIndex(current_ - 1);
}

void MainWindow::seekBy(double seconds) {
    player_.seekBy(seconds);
}

void MainWindow::adjustVolume(int delta) {
    volume_->setValue(qBound(0, volume_->value() + delta, kMaxVolume));
}

void MainWindow::toggleMute() {
    muted_ = !muted_;
    player_.setMuted(muted_);
}

void MainWindow::toggleFullscreen() {
    setWindowState(windowState() ^ Qt::WindowFullScreen);
}

void MainWindow::updatePlayButton(bool paused) {
    playButton_->setIcon(style()->standardIcon(paused ? QStyle::SP_MediaPlay : QStyle::SP_MediaPause));
}

void MainWindow::updateTime(double position) {
    if (!seekDragging_ && duration_ > 0)
        seek_->setValue(static_cast<int>(position / duration_ * kSeekSteps));
    time_->setText(formatTime(position) + " / " + formatTime(duration_));
}

QString MainWindow::formatTime(double seconds) {
    if (seconds < 0 || !std::isfinite(seconds))
        seconds = 0;
    const qint64 total = static_cast<qint64>(seconds);
    const qint64 h = total / 3600, m = (total / 60) % 60, s = total % 60;
    if (h > 0)
        return QString::asprintf("%lld:%02lld:%02lld", h, m, s);
    return QString::asprintf("%02lld:%02lld", m, s);
}

void MainWindow::closeEvent(QCloseEvent *event) {
    rememberCurrent();
    QSettings settings;
    settings.setValue("geometry", saveGeometry());
    QMainWindow::closeEvent(event);
}

void MainWindow::dragEnterEvent(QDragEnterEvent *event) {
    if (event->mimeData()->hasUrls())
        event->acceptProposedAction();
}

void MainWindow::dropEvent(QDropEvent *event) {
    QStringList paths;
    for (const QUrl &url : event->mimeData()->urls())
        if (url.isLocalFile())
            paths << url.toLocalFile();
    openFiles(paths);
}
