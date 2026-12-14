#include "mainwindow.h"

#include <QAction>
#include <QCollator>
#include <cmath>
#include <QDir>
#include <QCloseEvent>
#include <QCursor>
#include <QDockWidget>
#include <QDragEnterEvent>
#include <QDropEvent>
#include <QFileDialog>
#include <QFileInfo>
#include <QFontMetrics>
#include <QFrame>
#include <QHBoxLayout>
#include <QLabel>
#include <QListWidget>
#include <QListWidgetItem>
#include <QMenu>
#include <QMenuBar>
#include <QMouseEvent>
#include <QMimeData>
#include <QPainter>
#include <QResizeEvent>
#include <QSettings>
#include <QSlider>
#include <QStatusBar>
#include <QStyle>
#include <QTimer>
#include <QToolButton>
#include <QToolTip>
#include <QVBoxLayout>

#include <algorithm>
#include <cmath>

#include "icons.h"
#include "mpris.h"
#include "theme.h"
#include <QActionGroup>
#include <QApplication>
#include <iterator>
#include "resume.h"
#include "theme.h"

namespace {
constexpr int kSeekSteps = 1000;     // seek slider resolution
constexpr double kShortSeek = 5;     // Left / Right
constexpr double kLongSeek = 30;     // Shift+Left / Shift+Right
constexpr int kMaxVolume = 130;
constexpr int kIdleHideMs = 2500;    // controls hide this long after the pointer stops
constexpr int kPointerPollMs = 200;  // how often the pointer position is checked
constexpr int kVolumeHideMs = 300;   // grace period before the volume popup closes
const QStringList kMediaSuffixes{"mp4", "mkv", "webm", "avi", "mov", "mp3", "flac", "wav", "ogg", "m4a", "opus"};

// Media files in the same folder as `file`, in natural name order. `start` gets the index of `file`.
QStringList folderMedia(const QString &file, int *start) {
    const QFileInfo opened(file);
    QStringList names;
    for (const QFileInfo &fi : QDir(opened.absolutePath()).entryInfoList(QDir::Files | QDir::Readable))
        if (kMediaSuffixes.contains(fi.suffix(), Qt::CaseInsensitive))
            names << fi.absoluteFilePath();

    QCollator collator;
    collator.setNumericMode(true);
    collator.setCaseSensitivity(Qt::CaseInsensitive);
    std::sort(names.begin(), names.end(), [&collator](const QString &a, const QString &b) {
        return collator.compare(QFileInfo(a).fileName(), QFileInfo(b).fileName()) < 0;
    });

    const int index = names.indexOf(opened.absoluteFilePath());
    if (index < 0) {
        *start = 0;
        return {file};
    }
    *start = index;
    return names;
}
} // namespace

// Draws how much of the file is loaded ahead of the playhead, over the seek track.
class BufferBar : public QWidget {
public:
    explicit BufferBar(QWidget *parent) : QWidget(parent) {
        setAttribute(Qt::WA_TransparentForMouseEvents);
    }
    void setColor(const QColor &color) {
        color_ = color;
        update();
    }
    void setRange(double start, double end) {
        start_ = start;
        end_ = end;
        update();
    }

protected:
    void paintEvent(QPaintEvent *) override {
        QPainter p(this);
        p.setPen(Qt::NoPen);
        p.setBrush(color_);
        const qreal inset = 6; // the slider's handle keeps the track this far from each edge
        const qreal span = width() - 2 * inset;
        const qreal y = height() / 2.0 - 2;
        p.drawRoundedRect(QRectF(inset + start_ * span, y, (end_ - start_) * span, 4), 2, 2);
    }

private:
    QColor color_{0x55, 0x55, 0x55};
    double start_ = 0;
    double end_ = 0;
};

// Index of the named theme, or the default (Onyx Cinema) when the name is unknown.
int themeIndexNamed(const QString &name) {
    for (int i = 0; i < static_cast<int>(std::size(kThemes)); ++i)
        if (name == kThemes[i].name)
            return i;
    return 0;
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
        updateBuffer();
        if (current_ >= 0 && current_ < lengths_.size()) {
            lengths_[current_] = d;
            updateList();
        }
        if (pendingResume_) {
            if (auto target = Resume::resumeTarget(pendingResume_, d))
                player_.seek(*target);
            pendingResume_.reset();
        }
    });
    connect(&player_, &Player::pausedChanged, this, [this](bool paused) {
        updatePlayButton(paused);
        updateMpris();
        if (paused) {
            rememberCurrent();
            showControls();
        }
    });
    connect(&player_, &Player::bufferedChanged, this, [this](double ahead) {
        bufferedAhead_ = ahead;
        updateBuffer();
    });
    connect(&player_, &Player::fileEnded, this, [this](bool naturalEnd) {
        if (naturalEnd) {
            Resume::remember(playlist_.value(current_), 0, 0); // finished: forget the place
            nextTrack();
        }
    });

    mpris_ = new MprisService(this);
    connect(mpris_, &MprisService::command, this, [this](const QString &name) {
        if (name == "play-pause")
            togglePause();
        else if (name == "play")
            player_.setPaused(false);
        else if (name == "pause")
            player_.setPaused(true);
        else if (name == "stop")
            stopPlayback();
        else if (name == "next")
            nextTrack();
        else if (name == "previous")
            previousTrack();
        else if (name == "raise") {
            show();
            raise();
            activateWindow();
        } else if (name == "quit")
            close();
    });
    connect(mpris_, &MprisService::volumeRequested, this, [this](double fraction) {
        // A bus caller can send any number: ignore NaN and infinity, and keep the value inside the slider's range.
        if (!std::isfinite(fraction)) return;
        volume_->setValue(qRound(qBound(0.0, fraction, kMaxVolume / 100.0) * 100));
    });

    QSettings settings;
    volumeLevel_ = settings.value("volume", 100).toInt();
    volume_->setValue(volumeLevel_);
    restoreGeometry(settings.value("geometry").toByteArray());
    applyTheme(themeIndexNamed(settings.value("theme").toString()));
    showControls();
}

void MainWindow::buildControls() {
    controlBar_ = new QWidget(this);
    controlBar_->setObjectName("controlBar");
    controlBar_->setAttribute(Qt::WA_StyledBackground, true);
    auto *row = new QHBoxLayout(controlBar_);
    row->setContentsMargins(10, 6, 10, 6);
    row->setSpacing(4);

    auto makeButton = [this](Glyph glyph, const QString &tip) {
        auto *button = new QToolButton(controlBar_);
        button->setIcon(glyphIcon(glyph));
        button->setProperty("glyph", static_cast<int>(glyph));
        button->setIconSize(QSize(20, 20));
        button->setToolTip(tip);
        button->setAccessibleName(tip.section(" (", 0, 0)); // the name without the shortcut
        button->setFixedSize(34, 30);
        button->setCursor(Qt::PointingHandCursor);
        return button;
    };

    auto *prev = makeButton(Glyph::Previous, "Previous (PgUp)");
    connect(prev, &QToolButton::clicked, this, &MainWindow::previousTrack);

    playButton_ = makeButton(Glyph::Play, "Play / Pause (Space)");
    connect(playButton_, &QToolButton::clicked, this, &MainWindow::togglePause);

    auto *stop = makeButton(Glyph::Stop, "Stop (.)");
    connect(stop, &QToolButton::clicked, this, &MainWindow::stopPlayback);

    auto *next = makeButton(Glyph::Next, "Next (PgDn)");
    connect(next, &QToolButton::clicked, this, &MainWindow::nextTrack);

    seek_ = new QSlider(Qt::Horizontal, controlBar_);
    seek_->setObjectName("seek");
    seek_->setAccessibleName("Seek");
    seek_->setRange(0, kSeekSteps);
    seek_->setFocusPolicy(Qt::NoFocus); // arrow keys belong to the playback shortcuts
    seek_->setMouseTracking(true);
    seek_->installEventFilter(this);
    buffer_ = new BufferBar(seek_);
    buffer_->setGeometry(seek_->rect());
    buffer_->show();
    connect(seek_, &QSlider::sliderPressed, this, [this] { seekDragging_ = true; });
    connect(seek_, &QSlider::sliderReleased, this, [this] {
        seekDragging_ = false;
        if (duration_ > 0)
            player_.seek(duration_ * seek_->value() / kSeekSteps);
    });

    // Inter 12px, as in the Figma starter; Qt falls back to the system font if Inter isn't installed.
    time_ = new QLabel("00:00 / 00:00", controlBar_);
    time_->setObjectName("timeLabel");
    QFont readout("Inter");
    readout.setPixelSize(12);
    time_->setFont(readout);
    time_->setMinimumWidth(QFontMetrics(readout).horizontalAdvance("00:00:00 / 00:00:00") + 4);

    // Volume: a button that mutes; hovering shows the level in a small popup.
    volumeButton_ = makeButton(Glyph::Volume, "Mute (M)");
    volumeButton_->installEventFilter(this);
    connect(volumeButton_, &QToolButton::clicked, this, &MainWindow::toggleMute);

    volumePopup_ = new QFrame(nullptr, Qt::ToolTip | Qt::FramelessWindowHint);
    volumePopup_->setObjectName("volumePopup");
    volumePopup_->setAttribute(Qt::WA_ShowWithoutActivating);
    volumePopup_->installEventFilter(this);
    auto *popupLayout = new QVBoxLayout(volumePopup_);
    popupLayout->setContentsMargins(10, 10, 10, 10);
    volume_ = new QSlider(Qt::Vertical, volumePopup_);
    volume_->setAccessibleName("Volume");
    volume_->setRange(0, kMaxVolume);
    volume_->setFixedHeight(130);
    volume_->setFocusPolicy(Qt::NoFocus);
    popupLayout->addWidget(volume_, 0, Qt::AlignHCenter);
    connect(volume_, &QSlider::valueChanged, this, [this](int v) {
        volumeLevel_ = v;
        player_.setVolume(v);
        QSettings().setValue("volume", v);
        updateVolumeButton();
        updateMpris();
    });
    volumePopup_->setFixedSize(60, 150); // matches the Figma volume popup
    volumePopup_->hide();

    volumeHideTimer_ = new QTimer(this);
    volumeHideTimer_->setSingleShot(true);
    volumeHideTimer_->setInterval(kVolumeHideMs);
    connect(volumeHideTimer_, &QTimer::timeout, volumePopup_, &QWidget::hide);

    row->addWidget(prev);
    row->addWidget(playButton_);
    row->addWidget(stop);
    row->addWidget(next);
    row->addWidget(seek_, 1);
    row->addWidget(time_);
    row->addWidget(volumeButton_);

    // Video on top, controls underneath.
    auto *holder = new QWidget(this);
    auto *layout = new QVBoxLayout(holder);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->setSpacing(0);
    layout->addWidget(video_, 1);
    layout->addWidget(controlBar_);
    setCentralWidget(holder);

    // Shown over the black video area while nothing is loaded.
    hint_ = new QLabel("Drop a file here, or press Ctrl+O to open one", video_);
    hint_->setObjectName("emptyHint");
    hint_->setAlignment(Qt::AlignCenter);
    hint_->setAttribute(Qt::WA_TransparentForMouseEvents);

    dock_ = new QDockWidget("Playlist", this);
    dock_->setObjectName("playlistDock");
    list_ = new QListWidget(dock_);
    list_->setAccessibleName("Playlist");
    dock_->setWidget(list_);
    addDockWidget(Qt::RightDockWidgetArea, dock_);
    dock_->hide();
    connect(list_, &QListWidget::itemDoubleClicked, this,
            [this](QListWidgetItem *item) { playIndex(list_->row(item)); });

    idleTimer_ = new QTimer(this);
    idleTimer_->setSingleShot(true);
    idleTimer_->setInterval(kIdleHideMs);
    connect(idleTimer_, &QTimer::timeout, this, &MainWindow::hideControls);

    pointerTimer_ = new QTimer(this);
    pointerTimer_->setInterval(kPointerPollMs);
    connect(pointerTimer_, &QTimer::timeout, this, &MainWindow::pollPointer);
    pointerTimer_->start();
    lastCursor_ = QCursor::pos();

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
    // Each action also answers the keyboard's own media keys, where it has one.
    addAction(playback, "Play / Pause", Qt::Key_Space, [this] { togglePause(); })->setShortcuts(
        {Qt::Key_Space, Qt::Key_MediaTogglePlayPause, Qt::Key_MediaPlay, Qt::Key_MediaPause});
    addAction(playback, "Stop", Qt::Key_Period, [this] { stopPlayback(); })->setShortcuts(
        {Qt::Key_Period, Qt::Key_MediaStop});
    playback->addSeparator();
    addAction(playback, "Previous Track", Qt::Key_PageUp, [this] { previousTrack(); })->setShortcuts(
        {Qt::Key_PageUp, Qt::Key_MediaPrevious});
    addAction(playback, "Next Track", Qt::Key_PageDown, [this] { nextTrack(); })->setShortcuts(
        {Qt::Key_PageDown, Qt::Key_MediaNext});
    playback->addSeparator();
    addAction(playback, "Back 5 seconds", Qt::Key_Left, [this] { seekBy(-kShortSeek); });
    addAction(playback, "Forward 5 seconds", Qt::Key_Right, [this] { seekBy(kShortSeek); });
    addAction(playback, "Back 30 seconds", QKeySequence(Qt::SHIFT | Qt::Key_Left), [this] { seekBy(-kLongSeek); });
    addAction(playback, "Forward 30 seconds", QKeySequence(Qt::SHIFT | Qt::Key_Right), [this] { seekBy(kLongSeek); });
    playback->addSeparator();
    loopAction_ = playback->addAction("Loop File");
    loopAction_->setCheckable(true);
    loopAction_->setShortcut(Qt::Key_L);
    loopAction_->setShortcutContext(Qt::WindowShortcut);
    connect(loopAction_, &QAction::toggled, this, [this](bool on) { player_.setLoop(on); });

    auto *view = menuBar()->addMenu("&View");
    addAction(view, "Volume Up", Qt::Key_Up, [this] { adjustVolume(5); })->setShortcuts({Qt::Key_Up, Qt::Key_VolumeUp});
    addAction(view, "Volume Down", Qt::Key_Down, [this] { adjustVolume(-5); })->setShortcuts({Qt::Key_Down, Qt::Key_VolumeDown});
    addAction(view, "Mute", Qt::Key_M, [this] { toggleMute(); })->setShortcuts({Qt::Key_M, Qt::Key_VolumeMute});
    addAction(view, "Fullscreen", Qt::Key_F, [this] { toggleFullscreen(); });
    addAction(view, "Fullscreen (Alt+Enter)", QKeySequence(Qt::ALT | Qt::Key_Return), [this] { toggleFullscreen(); });
    view->addSeparator();
    auto *themeMenu = view->addMenu("Theme");
    themeGroup_ = new QActionGroup(themeMenu);
    for (int i = 0; i < static_cast<int>(std::size(kThemes)); ++i) {
        QAction *action = themeMenu->addAction(kThemes[i].name);
        action->setCheckable(true);
        themeGroup_->addAction(action);
        connect(action, &QAction::triggered, this, [this, i] { applyTheme(i); });
    }
    view->addSeparator();
    auto *playlistToggle = dock_->toggleViewAction();
    playlistToggle->setText("Playlist");
    playlistToggle->setShortcut(QKeySequence(Qt::CTRL | Qt::Key_7));
    view->addAction(playlistToggle);
}

void MainWindow::openFiles(const QStringList &paths) {
    if (paths.isEmpty())
        return;
    // One file opened on its own: queue the rest of its folder, in name order, and start at that file.
    int start = 0;
    const QStringList list = paths.size() == 1 ? folderMedia(paths.first(), &start) : paths;
    rememberCurrent();
    playlist_ = list;
    lengths_ = QVector<double>(list.size(), 0.0);
    list_->clear();
    for (const QString &p : list)
        list_->addItem(QFileInfo(p).fileName());
    hint_->hide();
    playIndex(start);
    QTimer::singleShot(0, this, [this] { probeNextLength(); });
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
    bufferedAhead_ = 0;
    updateBuffer();
    stopped_ = false;
    updateList();
    updateMpris();
    showControls();
}

void MainWindow::updateList() {
    for (int i = 0; i < list_->count() && i < playlist_.size(); ++i) {
        QListWidgetItem *item = list_->item(i);
        QString text = QFileInfo(playlist_.at(i)).fileName();
        if (i < lengths_.size() && lengths_.at(i) > 0)
            text += "    " + formatTime(lengths_.at(i));
        item->setText(text);
        QFont f = item->font();
        f.setBold(i == current_);
        item->setFont(f);
    }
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
    stopped_ = true;
    updateMpris();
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
    updateVolumeButton();
}

void MainWindow::toggleFullscreen() {
    setWindowState(windowState() ^ Qt::WindowFullScreen);
}

void MainWindow::applyTheme(int index) {
    const Theme &theme = kThemes[index];
    qApp->setStyleSheet(styleSheetFor(theme));
    iconInk_ = QColor(theme.icon);
    buffer_->setColor(QColor(theme.buffer));
    for (QToolButton *button : controlBar_->findChildren<QToolButton *>()) {
        const QVariant glyph = button->property("glyph");
        if (glyph.isValid())
            button->setIcon(glyphIcon(static_cast<Glyph>(glyph.toInt()), iconInk_));
    }
    updatePlayButton(player_.paused());
    updateVolumeButton();
    themeGroup_->actions().at(index)->setChecked(true);
    QSettings().setValue("theme", theme.name);
}

void MainWindow::updatePlayButton(bool paused) {
    playButton_->setIcon(glyphIcon(paused ? Glyph::Play : Glyph::Pause, iconInk_));
    playButton_->setToolTip(paused ? "Play (Space)" : "Pause (Space)");
    playButton_->setAccessibleName(paused ? "Play" : "Pause");
}

void MainWindow::updateVolumeButton() {
    const bool silent = muted_ || volume_->value() == 0;
    volumeButton_->setIcon(glyphIcon(silent ? Glyph::Muted : Glyph::Volume, iconInk_));
    volumeButton_->setAccessibleName(muted_ ? "Unmute" : "Mute");
    volumeButton_->setToolTip(muted_ ? "Unmute (M)"
                                     : QString("Volume %1%  ·  click to mute").arg(volume_->value()));
}

void MainWindow::updateTime(double position) {
    if (!seekDragging_ && duration_ > 0)
        seek_->setValue(static_cast<int>(position / duration_ * kSeekSteps));
    time_->setText(formatTime(position) + " / " + formatTime(duration_));
    updateBuffer();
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

void MainWindow::showControls() {
    if (!controlBar_->isVisible())
        controlBar_->show();
    idleTimer_->start(); // restarts the countdown
}

void MainWindow::hideControls() {
    if (current_ < 0 || player_.paused())
        return; // nothing playing: keep the bar visible
    // Only hide while the pointer is over the window; if it is elsewhere, keep the bar.
    if (!frameGeometry().contains(QCursor::pos()) || pointerOverControls()) {
        idleTimer_->start(); // check again later
        return;
    }
    controlBar_->hide();
}

bool MainWindow::pointerOverControls() const {
    const QPoint p = QCursor::pos();
    if (controlBar_->rect().contains(controlBar_->mapFromGlobal(p)))
        return true;
    return volumePopup_->isVisible() && volumePopup_->frameGeometry().contains(p);
}

void MainWindow::pollPointer() {
    // mpv's child window takes the mouse, so Qt never sees the movement; poll instead.
    const QPoint p = QCursor::pos();
    if (p == lastCursor_)
        return;
    lastCursor_ = p;
    if (frameGeometry().contains(p))
        showControls();
}

void MainWindow::showVolumePopup() {
    volumeHideTimer_->stop();
    const QPoint anchor = volumeButton_->mapToGlobal(QPoint(volumeButton_->width() / 2, 0));
    volumePopup_->move(anchor.x() - volumePopup_->width() / 2, anchor.y() - volumePopup_->height() - 4);
    volumePopup_->show();
}

void MainWindow::scheduleVolumeHide() {
    volumeHideTimer_->start();
}

void MainWindow::showSeekTooltip(const QPoint &local) {
    if (duration_ <= 0)
        return;
    const int value = qBound(0, QStyle::sliderValueFromPosition(0, kSeekSteps, local.x(), seek_->width()), kSeekSteps);
    QToolTip::showText(seek_->mapToGlobal(local), formatTime(duration_ * value / kSeekSteps), seek_);
}

bool MainWindow::eventFilter(QObject *watched, QEvent *event) {
    if (watched == volumeButton_ || watched == volumePopup_) {
        if (event->type() == QEvent::Enter)
            showVolumePopup();
        else if (event->type() == QEvent::Leave)
            scheduleVolumeHide();
    } else if (watched == seek_) {
        if (event->type() == QEvent::Resize && buffer_)
            buffer_->setGeometry(seek_->rect());
        else if (event->type() == QEvent::MouseMove)
            showSeekTooltip(static_cast<QMouseEvent *>(event)->position().toPoint());
        else if (event->type() == QEvent::Leave)
            QToolTip::hideText();
    }
    return QMainWindow::eventFilter(watched, event);
}

void MainWindow::resizeEvent(QResizeEvent *event) {
    QMainWindow::resizeEvent(event);
    if (hint_)
        hint_->setGeometry(video_->rect());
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
    for (const QUrl &url : event->mimeData()->urls()) {
        if (!url.isLocalFile()) continue;
        const QString path = url.toLocalFile();
        if (kMediaSuffixes.contains(QFileInfo(path).suffix(), Qt::CaseInsensitive))
            paths << path;
    }
    openFiles(paths);
}

void MainWindow::probeNextLength() {
    // Read the length of one track at a time, so the window stays responsive between tracks.
    for (int i = 0; i < playlist_.size(); ++i) {
        if (i == current_ || lengths_.at(i) != 0)
            continue; // the playing track reports its own length; -1 marks a file that failed
        const double seconds = Player::probeDuration(playlist_.at(i));
        lengths_[i] = seconds > 0 ? seconds : -1;
        updateList();
        QTimer::singleShot(0, this, [this] { probeNextLength(); });
        return;
    }
}

void MainWindow::updateBuffer() {
    if (!buffer_)
        return;
    if (duration_ <= 0) {
        buffer_->setRange(0, 0);
        return;
    }
    const double start = qBound(0.0, player_.position() / duration_, 1.0);
    const double end = qBound(start, (player_.position() + bufferedAhead_) / duration_, 1.0);
    buffer_->setRange(start, end);
}

void MainWindow::updateMpris() {
    if (!mpris_)
        return;
    QString status = "Stopped";
    QString title;
    if (!stopped_ && current_ >= 0 && current_ < playlist_.size()) {
        title = QFileInfo(playlist_.at(current_)).fileName();
        status = player_.paused() ? "Paused" : "Playing";
    }
    mpris_->update(status, title, volume_->value() / 100.0, current_ + 1 < playlist_.size(), current_ > 0);
}
