#include "mpris.h"

#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusObjectPath>
#include <QStringList>

namespace {
const char kServiceName[] = "org.mpris.MediaPlayer2.lumin_player_native";
const char kObjectPath[] = "/org/mpris/MediaPlayer2";
const char kPlayerInterface[] = "org.mpris.MediaPlayer2.Player";
} // namespace

namespace {
QVariantMap metadataFor(const QString &title) {
    QVariantMap map;
    map["mpris:trackid"] = QVariant::fromValue(QDBusObjectPath("/org/mpris/MediaPlayer2/Track/1"));
    if (!title.isEmpty())
        map["xesam:title"] = title;
    return map;
}
} // namespace

MprisRootAdaptor::MprisRootAdaptor(MprisService *service) : QDBusAbstractAdaptor(service), service_(service) {}

void MprisRootAdaptor::Raise() {
    service_->request("raise");
}

void MprisRootAdaptor::Quit() {
    service_->request("quit");
}

MprisPlayerAdaptor::MprisPlayerAdaptor(MprisService *service) : QDBusAbstractAdaptor(service), service_(service) {}

QString MprisPlayerAdaptor::playbackStatus() const {
    return service_->status();
}

QVariantMap MprisPlayerAdaptor::metadata() const {
    return metadataFor(service_->title());
}

double MprisPlayerAdaptor::volume() const {
    return service_->volume();
}

void MprisPlayerAdaptor::setVolume(double fraction) {
    service_->requestVolume(fraction);
}

bool MprisPlayerAdaptor::canGoNext() const {
    return service_->canGoNext();
}

bool MprisPlayerAdaptor::canGoPrevious() const {
    return service_->canGoPrevious();
}

void MprisPlayerAdaptor::Next() {
    service_->request("next");
}

void MprisPlayerAdaptor::Previous() {
    service_->request("previous");
}

void MprisPlayerAdaptor::Pause() {
    service_->request("pause");
}

void MprisPlayerAdaptor::PlayPause() {
    service_->request("play-pause");
}

void MprisPlayerAdaptor::Play() {
    service_->request("play");
}

void MprisPlayerAdaptor::Stop() {
    service_->request("stop");
}

MprisService::MprisService(QObject *parent) : QObject(parent) {
    new MprisRootAdaptor(this);
    new MprisPlayerAdaptor(this);

    QDBusConnection bus = QDBusConnection::sessionBus();
    if (!bus.isConnected())
        return; // no session bus (for example in a bare test environment): run without MPRIS
    registered_ = bus.registerService(kServiceName)
               && bus.registerObject(kObjectPath, this, QDBusConnection::ExportAdaptors);
}

MprisService::~MprisService() {
    if (registered_) {
        QDBusConnection bus = QDBusConnection::sessionBus();
        bus.unregisterObject(kObjectPath);
        bus.unregisterService(kServiceName);
    }
}

void MprisService::update(const QString &status, const QString &title, double volume, bool canGoNext, bool canGoPrevious) {
    QVariantMap changed;
    if (status != status_) {
        status_ = status;
        changed["PlaybackStatus"] = status;
    }
    if (title != title_) {
        title_ = title;
        changed["Metadata"] = metadataFor(title_);
    }
    if (volume != volume_) {
        volume_ = volume;
        changed["Volume"] = volume;
    }
    if (canGoNext != canGoNext_) {
        canGoNext_ = canGoNext;
        changed["CanGoNext"] = canGoNext;
    }
    if (canGoPrevious != canGoPrevious_) {
        canGoPrevious_ = canGoPrevious;
        changed["CanGoPrevious"] = canGoPrevious;
    }
    if (!changed.isEmpty())
        notify(changed);
}

void MprisService::notify(const QVariantMap &changed) {
    if (!registered_)
        return;
    QDBusMessage msg = QDBusMessage::createSignal(kObjectPath, "org.freedesktop.DBus.Properties", "PropertiesChanged");
    msg << QString(kPlayerInterface) << changed << QStringList();
    QDBusConnection::sessionBus().send(msg);
}
