#pragma once

// MPRIS (org.mpris.MediaPlayer2) on the session bus. Registering as a media player lets the
// desktop send the keyboard's media keys to this app instead of showing "unavailable".

#include <QDBusAbstractAdaptor>
#include <QObject>
#include <QString>
#include <QVariantMap>

class MprisService;

// org.mpris.MediaPlayer2: raise the window or quit the app.
class MprisRootAdaptor : public QDBusAbstractAdaptor {
    Q_OBJECT
    Q_CLASSINFO("D-Bus Interface", "org.mpris.MediaPlayer2")
    Q_PROPERTY(bool CanQuit READ canQuit)
    Q_PROPERTY(bool CanRaise READ canRaise)
    Q_PROPERTY(bool HasTrackList READ hasTrackList)
    Q_PROPERTY(bool CanSetFullscreen READ canSetFullscreen)
    Q_PROPERTY(QString Identity READ identity)
    Q_PROPERTY(QString DesktopEntry READ desktopEntry)
    Q_PROPERTY(QStringList SupportedUriSchemes READ supportedUriSchemes)
    Q_PROPERTY(QStringList SupportedMimeTypes READ supportedMimeTypes)

public:
    explicit MprisRootAdaptor(MprisService *service);

    bool canQuit() const { return true; }
    bool canRaise() const { return true; }
    bool hasTrackList() const { return false; }
    bool canSetFullscreen() const { return false; }
    QString identity() const { return "Lumin Player (Native)"; }
    QString desktopEntry() const { return "lumin-player-native"; }
    QStringList supportedUriSchemes() const { return {"file"}; }
    QStringList supportedMimeTypes() const { return {}; }

public slots:
    void Raise();
    void Quit();

private:
    MprisService *service_;
};

// org.mpris.MediaPlayer2.Player: transport controls and the state the desktop displays.
class MprisPlayerAdaptor : public QDBusAbstractAdaptor {
    Q_OBJECT
    Q_CLASSINFO("D-Bus Interface", "org.mpris.MediaPlayer2.Player")
    Q_PROPERTY(QString PlaybackStatus READ playbackStatus)
    Q_PROPERTY(QVariantMap Metadata READ metadata)
    Q_PROPERTY(double Volume READ volume WRITE setVolume)
    Q_PROPERTY(bool CanGoNext READ canGoNext)
    Q_PROPERTY(bool CanGoPrevious READ canGoPrevious)
    Q_PROPERTY(bool CanPlay READ canPlay)
    Q_PROPERTY(bool CanPause READ canPause)
    Q_PROPERTY(bool CanSeek READ canSeek)
    Q_PROPERTY(bool CanControl READ canControl)

public:
    explicit MprisPlayerAdaptor(MprisService *service);

    QString playbackStatus() const;
    QVariantMap metadata() const;
    double volume() const;
    void setVolume(double fraction);
    bool canGoNext() const;
    bool canGoPrevious() const;
    bool canPlay() const { return true; }
    bool canPause() const { return true; }
    bool canSeek() const { return false; }
    bool canControl() const { return true; }

public slots:
    void Next();
    void Previous();
    void Pause();
    void PlayPause();
    void Play();
    void Stop();

private:
    MprisService *service_;
};

class MprisService : public QObject {
    Q_OBJECT
public:
    explicit MprisService(QObject *parent = nullptr);
    ~MprisService() override;

    bool registered() const { return registered_; }

    // Called by the window whenever playback state changes. Only changed values are sent.
    void update(const QString &status, const QString &title, double volume, bool canGoNext, bool canGoPrevious);

    // Used by the adaptors to read the current state.
    QString status() const { return status_; }
    QString title() const { return title_; }
    double volume() const { return volume_; }
    bool canGoNext() const { return canGoNext_; }
    bool canGoPrevious() const { return canGoPrevious_; }

    // Used by the adaptors to pass a request to the window.
    void request(const QString &name) { emit command(name); }
    void requestVolume(double fraction) { emit volumeRequested(fraction); }

signals:
    // "play-pause", "play", "pause", "stop", "next", "previous", "raise" or "quit".
    void command(const QString &name);
    void volumeRequested(double fraction);

private:
    void notify(const QVariantMap &changed);

    bool registered_ = false;
    QString status_ = "Stopped";
    QString title_;
    double volume_ = 1.0;
    bool canGoNext_ = false;
    bool canGoPrevious_ = false;
};
