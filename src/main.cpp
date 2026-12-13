#include <clocale>

#include <QApplication>

#include "mainwindow.h"

int main(int argc, char *argv[]) {
    QApplication app(argc, argv);
    // mpv parses numbers with the C locale; Qt sets the user locale at startup.
    std::setlocale(LC_NUMERIC, "C");
    QApplication::setOrganizationName("Lumin");
    QApplication::setApplicationName("Lumin Player");

    MainWindow window;
    window.show();

    QStringList files;
    for (int i = 1; i < argc; ++i)
        files << QString::fromLocal8Bit(argv[i]);
    if (!files.isEmpty())
        window.openFiles(files);

    return app.exec();
}
