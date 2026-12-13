#include "icons.h"

#include <QPainter>
#include <QPixmap>
#include <QPolygonF>

namespace {
constexpr int kPixels = 48; // drawn on a 24-unit grid at 2x

void drawGlyph(QPainter &p, Glyph glyph, const QColor &ink) {
    p.setPen(Qt::NoPen);
    p.setBrush(ink);
    switch (glyph) {
    case Glyph::Play:
        p.drawPolygon(QPolygonF() << QPointF(7, 5) << QPointF(19, 12) << QPointF(7, 19));
        break;
    case Glyph::Pause:
        p.drawRoundedRect(QRectF(6, 5, 4, 14), 1, 1);
        p.drawRoundedRect(QRectF(14, 5, 4, 14), 1, 1);
        break;
    case Glyph::Stop:
        p.drawRoundedRect(QRectF(6, 6, 12, 12), 1.5, 1.5);
        break;
    case Glyph::Previous:
        p.drawRect(QRectF(5, 6, 2.5, 12));
        p.drawPolygon(QPolygonF() << QPointF(19, 6) << QPointF(19, 18) << QPointF(8.5, 12));
        break;
    case Glyph::Next:
        p.drawRect(QRectF(16.5, 6, 2.5, 12));
        p.drawPolygon(QPolygonF() << QPointF(5, 6) << QPointF(5, 18) << QPointF(15.5, 12));
        break;
    case Glyph::Volume:
    case Glyph::Muted:
        p.drawPolygon(QPolygonF() << QPointF(3, 9) << QPointF(7, 9) << QPointF(12, 5)
                                  << QPointF(12, 19) << QPointF(7, 15) << QPointF(3, 15));
        break;
    }

    QPen stroke(ink, 1.8, Qt::SolidLine, Qt::RoundCap);
    if (glyph == Glyph::Volume) {
        p.setPen(stroke);
        p.setBrush(Qt::NoBrush);
        p.drawArc(QRectF(12, 7.5, 5, 9), -60 * 16, 120 * 16);
        p.drawArc(QRectF(12, 4, 10, 16), -60 * 16, 120 * 16);
    } else if (glyph == Glyph::Muted) {
        p.setPen(stroke);
        p.drawLine(QPointF(15, 9), QPointF(21, 15));
        p.drawLine(QPointF(21, 9), QPointF(15, 15));
    }
}
} // namespace

QIcon glyphIcon(Glyph glyph, QColor ink) {
    QPixmap pixmap(kPixels, kPixels);
    pixmap.fill(Qt::transparent);
    QPainter painter(&pixmap);
    painter.setRenderHint(QPainter::Antialiasing);
    painter.scale(2, 2);
    drawGlyph(painter, glyph, ink);
    painter.end();
    return QIcon(pixmap);
}
