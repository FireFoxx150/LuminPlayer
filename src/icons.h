#pragma once

#include <QIcon>

// Transport and volume glyphs, drawn in code so no SVG module is needed.
enum class Glyph { Play, Pause, Stop, Previous, Next, Volume, Muted };

QIcon glyphIcon(Glyph glyph);
