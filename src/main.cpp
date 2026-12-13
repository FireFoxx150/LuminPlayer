#include <QApplication>

#include "mainwindow.h"
#include "theme.h"

int main(int argc, char *argv[]) {
    QApplication app(argc, argv);
    app.setStyle("Fusion");
    app.setStyleSheet(kStyleSheet);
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
