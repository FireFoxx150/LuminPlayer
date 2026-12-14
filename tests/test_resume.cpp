#include <cmath>

#include <QtTest>

#include "resume.h"

class TestResume : public QObject {
    Q_OBJECT

private slots:
    void resumesMidFile() {
        auto t = Resume::resumeTarget(12.0, 600.0);
        QVERIFY(t.has_value());
        QCOMPARE(*t, 12.0);
    }

    void startsShortFilesFromBeginning() {
        QVERIFY(!Resume::resumeTarget(12.0, 20.0).has_value());
    }

    void ignoresTooEarlyPositions() {
        QVERIFY(!Resume::resumeTarget(3.0, 600.0).has_value());
    }

    void ignoresFinishedFiles() {
        QVERIFY(!Resume::resumeTarget(595.0, 600.0).has_value());
    }

    void ignoresUnknownDuration() {
        QVERIFY(!Resume::resumeTarget(12.0, NAN).has_value());
    }

    void ignoresNaNSavedPosition() {
        QVERIFY(!Resume::resumeTarget(NAN, 600.0).has_value());
    }

    void noSavedPositionMeansNothingToResume() {
        QVERIFY(!Resume::resumeTarget(std::nullopt, 600.0).has_value());
    }
};

QTEST_MAIN(TestResume)
#include "test_resume.moc"
