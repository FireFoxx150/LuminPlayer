// Remembers where each file was left, so it can start there next time.
#pragma once

#include <optional>

#include <QString>

namespace Resume {

// Where to start a file, or nothing if it should start from the beginning.
// Short files, very early positions and positions near the end are not resumed.
std::optional<double> resumeTarget(std::optional<double> saved, double duration);

// Position saved for a file, if any.
std::optional<double> savedPosition(const QString &path);

// Save the position, or forget it when the file should start from the beginning.
void remember(const QString &path, double position, double duration);

} // namespace Resume
