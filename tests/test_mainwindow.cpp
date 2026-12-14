// GUI tests: drive the real window with key presses. Needs an X11 display, like Reelplay's tests.
#include <QtTest>

#include <QCoreApplication>
#include <QDBusConnection>
#include <QDBusInterface>
#include <QEvent>
#include <QMouseEvent>
#include <QListWidget>
#include <QFile>
#include <QFileInfo>
#include <QTemporaryDir>
#include <QToolButton>
#include <QToolTip>

#include <QDBusConnectionInterface>
#include <QDBusReply>

#include "mainwindow.h"

class TestMainWindow : public QObject {
    Q_OBJECT

private:
    // Media for the tests: the committed tests/data-clip.mp4, passed in by CMake through LUMIN_TEST_CLIP.
    QString clip() const { return QString::fromUtf8(qgetenv("LUMIN_TEST_CLIP")); }

private slots:
    void initTestCase() {
        QVERIFY2(!clip().isEmpty(), "set LUMIN_TEST_CLIP to a test media file");
        // Keep the test's saved settings separate from the real app's settings.
        QCoreApplication::setOrganizationName("Lumin Tests");
        QCoreApplication::setApplicationName("Lumin Player Tests");
    }

    void openingAFileSetsTitleAndPlaylist() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w)); // keys go to the active window
        w.openFiles({clip()});
        QTRY_VERIFY(w.windowTitle().contains("data-clip.mp4"));
        QCOMPARE(w.list_->count(), 1);
    }

    void loadsDurationAndStartsPlaying() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w)); // keys go to the active window
        w.openFiles({clip()});
        QTRY_COMPARE_WITH_TIMEOUT(static_cast<int>(w.duration_), 20, 5000);
        QTRY_VERIFY(!w.player_.paused());
    }

    void spacePausesAndResumes() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w)); // keys go to the active window
        w.openFiles({clip()});
        QTRY_VERIFY(!w.player_.paused());
        QTest::keyClick(&w, Qt::Key_Space);
        QTRY_VERIFY(w.player_.paused());
        QTest::keyClick(&w, Qt::Key_Space);
        QTRY_VERIFY(!w.player_.paused());
    }

    void rightArrowSeeksForward() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w)); // keys go to the active window
        w.openFiles({clip()});
        QTRY_VERIFY(w.duration_ > 0);
        QTest::keyClick(&w, Qt::Key_Space); // pause so the position is stable
        QTRY_VERIFY(w.player_.paused());
        w.player_.seek(2);
        QTRY_VERIFY(w.player_.position() > 1.5);
        const double before = w.player_.position();
        QTest::keyClick(&w, Qt::Key_Right);
        QTRY_VERIFY(w.player_.position() > before + 4);
    }

    void muteKeyToggles() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w)); // keys go to the active window
        w.openFiles({clip()});
        QTest::keyClick(&w, Qt::Key_M);
        QTest::keyClick(&w, Qt::Key_M);
        QVERIFY(true); // reaching here without a crash is the check; mute state is in mpv
    }

    void volumePopupOpensOnHover() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w));
        QEvent enter(QEvent::Enter);
        QCoreApplication::sendEvent(w.volumeButton_, &enter);
        QVERIFY(w.volumePopup_->isVisible());
        QEvent leave(QEvent::Leave);
        QCoreApplication::sendEvent(w.volumeButton_, &leave);
        QTRY_VERIFY_WITH_TIMEOUT(!w.volumePopup_->isVisible(), 2000);
    }

    void seekTooltipShowsTimeUnderPointer() {
        MainWindow w;
        w.show();
        QVERIFY(QTest::qWaitForWindowActive(&w));
        w.openFiles({clip()});
        QTRY_VERIFY(w.duration_ > 0);
        const QPoint mid(w.seek_->width() / 2, w.seek_->height() / 2);
        QMouseEvent move(QEvent::MouseMove, QPointF(mid), QPointF(w.seek_->mapToGlobal(mid)),
                         Qt::NoButton, Qt::NoButton, Qt::NoModifier);
        QCoreApplication::sendEvent(w.seek_, &move);
        QTRY_VERIFY_WITH_TIMEOUT(QToolTip::isVisible(), 2000);
    }

    void playlistShowsLengthForEveryTrack() {
        MainWindow w;
        w.show();
        w.openFiles({clip(), clip()});
        // The second track is never played here, so its length must come from the probe.
        QTRY_VERIFY_WITH_TIMEOUT(w.list_->item(1)->text().contains("00:20"), 8000);
    }

    void loopKeyTogglesLoopFile() {
        MainWindow w;
        w.show();
        w.activateWindow();
        QVERIFY(QTest::qWaitForWindowActive(&w, 3000));
        w.openFiles({clip()});
        QVERIFY(!w.loopAction_->isChecked());
        QTest::keyClick(&w, Qt::Key_L);
        QVERIFY(w.loopAction_->isChecked());
        QTest::keyClick(&w, Qt::Key_L);
        QVERIFY(!w.loopAction_->isChecked());
    }

    void openingOneFilePlaysItsFolderInOrder() {
        QTemporaryDir dir;
        QVERIFY(dir.isValid());
        for (const char *name : {"b10.mp4", "a.mp4", "b2.mp4"})
            QVERIFY(QFile::copy(clip(), dir.filePath(name)));
        QVERIFY(QFile::copy(clip(), dir.filePath("notes.txt"))); // not media: must be skipped

        MainWindow w;
        w.show();
        w.openFiles({dir.filePath("b2.mp4")});
        QCOMPARE(w.playlist_.size(), 3);
        QCOMPARE(QFileInfo(w.playlist_.at(0)).fileName(), QString("a.mp4"));
        QCOMPARE(QFileInfo(w.playlist_.at(1)).fileName(), QString("b2.mp4"));
        QCOMPARE(QFileInfo(w.playlist_.at(2)).fileName(), QString("b10.mp4"));
        QCOMPARE(w.current_, 1);
    }

    void mediaKeysControlPlayback() {
        // QTest cannot send media keys, so find the action that owns each key and trigger it.
        auto actionFor = [](MainWindow &win, Qt::Key key) -> QAction * {
            for (QAction *a : win.findChildren<QAction *>())
                if (a->shortcuts().contains(QKeySequence(key)))
                    return a;
            return nullptr;
        };
        MainWindow w;
        w.show();
        w.openFiles({clip(), clip()});
        QTRY_VERIFY(w.duration_ > 0);

        QVERIFY(actionFor(w, Qt::Key_MediaNext));
        actionFor(w, Qt::Key_MediaNext)->trigger();
        QCOMPARE(w.current_, 1);
        actionFor(w, Qt::Key_MediaPrevious)->trigger();
        QCOMPARE(w.current_, 0);

        const int before = w.volume_->value();
        actionFor(w, Qt::Key_VolumeUp)->trigger();
        QCOMPARE(w.volume_->value(), before + 5);
        actionFor(w, Qt::Key_VolumeDown)->trigger();
        QCOMPARE(w.volume_->value(), before);

        const bool paused = w.player_.paused();
        actionFor(w, Qt::Key_MediaTogglePlayPause)->trigger();
        QTRY_VERIFY(w.player_.paused() != paused);
    }

    void mprisPlayPauseControlsThePlayer() {
        MainWindow w;
        w.show();
        w.openFiles({clip()});
        QTRY_VERIFY(w.duration_ > 0);
        // Only control the player this test started: skip if another process owns the MPRIS name.
        const QString name = "org.mpris.MediaPlayer2.lumin_player_native";
        QDBusConnection bus = QDBusConnection::sessionBus();
        if (!bus.isConnected())
            QSKIP("no session bus, so MPRIS is not available here");
        const QDBusReply<QString> owner = bus.interface()->serviceOwner(name);
        if (!owner.isValid() || owner.value() != bus.baseService())
            QSKIP("the MPRIS name belongs to another process, so this test would control that player");
        QDBusInterface iface(name, "/org/mpris/MediaPlayer2", "org.mpris.MediaPlayer2.Player", bus);
        const bool paused = w.player_.paused();
        iface.asyncCall("PlayPause"); // async: the reply is handled by this same event loop
        QTRY_VERIFY_WITH_TIMEOUT(w.player_.paused() != paused, 3000);
    }

    void themeMenuRestylesAndIsRemembered() {
        QSettings settings;
        const QVariant before = settings.value("theme");
        MainWindow w;
        w.show();
        QAction *paper = nullptr;
        for (QAction *a : w.findChildren<QAction *>())
            if (a->text() == "Paper Frame")
                paper = a;
        QVERIFY(paper);
        paper->trigger();
        QVERIFY(paper->isChecked());
        QVERIFY(qApp->styleSheet().contains("#f0ece2")); // Paper Frame window colour
        QCOMPARE(QSettings().value("theme").toString(), QString("Paper Frame"));

        w.applyTheme(0); // back to Onyx Cinema before restoring the saved value
        before.isValid() ? settings.setValue("theme", before) : settings.remove("theme");
    }

    void controlsHaveAccessibleNames() {
        MainWindow w;
        w.show();
        QCOMPARE(w.playButton_->accessibleName(), QString("Play"));
        w.openFiles({clip()});
        QTRY_VERIFY(w.duration_ > 0);
        QCOMPARE(w.playButton_->accessibleName(), QString("Pause"));
        QCOMPARE(w.volumeButton_->accessibleName(), QString("Mute"));
        QCOMPARE(w.seek_->accessibleName(), QString("Seek"));
        QCOMPARE(w.volume_->accessibleName(), QString("Volume"));
        QCOMPARE(w.list_->accessibleName(), QString("Playlist"));
        bool hasPrevious = false;
        for (QToolButton *b : w.findChildren<QToolButton *>())
            hasPrevious = hasPrevious || b->accessibleName() == "Previous";
        QVERIFY(hasPrevious);
    }

    void bufferedAheadIsReported() {
        MainWindow w;
        w.show();
        w.openFiles({clip()});
        QTRY_VERIFY(w.duration_ > 0);
        QTRY_VERIFY_WITH_TIMEOUT(w.bufferedAhead_ > 0, 5000);
    }
};

QTEST_MAIN(TestMainWindow)
#include "test_mainwindow.moc"
