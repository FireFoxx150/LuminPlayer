#include "resume.h"

#include <cmath>

#include <QCryptographicHash>
#include <QSettings>

namespace {

constexpr double kMinDuration = 30;   // shorter files always start from the beginning
constexpr double kMinPosition = 5;    // earlier than this is not worth resuming
constexpr double kFinishedMargin = 10; // within this of the end counts as finished

// QSettings treats '/' as a group separator, so keys are hashes of the path.
QString keyFor(const QString &path) {
    return QString::fromLatin1(QCryptographicHash::hash(path.toUtf8(), QCryptographicHash::Sha256).toHex());
}

} // namespace

namespace Resume {

std::optional<double> resumeTarget(std::optional<double> saved, double duration) {
    if (!saved || !std::isfinite(*saved) || !std::isfinite(duration) || duration < kMinDuration)
        return std::nullopt;
    if (*saved < kMinPosition || *saved > duration - kFinishedMargin)
        return std::nullopt;
    return saved;
}

std::optional<double> savedPosition(const QString &path) {
    QSettings settings;
    settings.beginGroup("resume");
    const QVariant v = settings.value(keyFor(path));
    settings.endGroup();
    if (!v.isValid())
        return std::nullopt;
    return v.toDouble();
}

void remember(const QString &path, double position, double duration) {
    QSettings settings;
    settings.beginGroup("resume");
    const bool finished = !std::isfinite(duration) || duration < kMinDuration
                          || position > duration - kFinishedMargin;
    if (finished || position < kMinPosition)
        settings.remove(keyFor(path));
    else
        settings.setValue(keyFor(path), std::floor(position));
    settings.endGroup();
}

} // namespace Resume
