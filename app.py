import sqlite3
import json
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)
DB_NAME = "gastos.db"


def get_db():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS meses_gastos (
                mes TEXT PRIMARY KEY,               -- Formato 'YYYY-MM', ej: '2026-12'
                descuento_pasanaku REAL NOT NULL DEFAULT 150.0,
                dias_marcados_json TEXT NOT NULL DEFAULT '[]'
            );

            CREATE TABLE IF NOT EXISTS recreos_mes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mes TEXT NOT NULL,
                dia_semana TEXT NOT NULL,           -- 'LUNES', 'MARTES', etc.
                total_dias INTEGER NOT NULL DEFAULT 0,
                costo_por_dia REAL NOT NULL DEFAULT 35.0,
                orden_visual INTEGER NOT NULL DEFAULT 1,
                FOREIGN KEY (mes) REFERENCES meses_gastos(mes) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS fotocopias_mes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mes TEXT NOT NULL,
                descripcion TEXT NOT NULL,
                monto REAL NOT NULL DEFAULT 0.0,
                FOREIGN KEY (mes) REFERENCES meses_gastos(mes) ON DELETE CASCADE
            );
        """)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/mes/<mes>", methods=["GET"])
def obtener_mes(mes):
    with get_db() as conn:
        cabecera = conn.execute(
            "SELECT * FROM meses_gastos WHERE mes = ?", (mes,)
        ).fetchone()

        if not cabecera:
            return jsonify({"existe": False, "mes": mes})

        recreos = conn.execute(
            "SELECT dia_semana, total_dias, costo_por_dia FROM recreos_mes WHERE mes = ? ORDER BY orden_visual",
            (mes,),
        ).fetchall()

        fotocopias = conn.execute(
            "SELECT descripcion, monto FROM fotocopias_mes WHERE mes = ?",
            (mes,),
        ).fetchall()

        return jsonify({
            "existe": True,
            "mes": mes,
            "descuento_pasanaku": cabecera["descuento_pasanaku"],
            "dias_marcados": json.loads(cabecera["dias_marcados_json"]),
            "recreos": [dict(r) for r in recreos],
            "fotocopias": [dict(f) for f in fotocopias],
        })


@app.route("/api/mes/<mes>", methods=["POST"])
def guardar_mes(mes):
    data = request.get_json(silent=True) or {}
    descuento = float(data.get("descuento_pasanaku", 0))
    dias_marcados = json.dumps(data.get("dias_marcados", []))
    recreos = data.get("recreos", [])
    fotocopias = data.get("fotocopias", [])

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO meses_gastos (mes, descuento_pasanaku, dias_marcados_json)
            VALUES (?, ?, ?)
            ON CONFLICT(mes) DO UPDATE SET
                descuento_pasanaku = excluded.descuento_pasanaku,
                dias_marcados_json = excluded.dias_marcados_json
            """,
            (mes, descuento, dias_marcados),
        )

        conn.execute("DELETE FROM recreos_mes WHERE mes = ?", (mes,))
        for idx, r in enumerate(recreos, start=1):
            conn.execute(
                """
                INSERT INTO recreos_mes (mes, dia_semana, total_dias, costo_por_dia, orden_visual)
                VALUES (?, ?, ?, ?, ?)
                """,
                (mes, r["dia_semana"], int(r["total_dias"]), float(r["costo_por_dia"]), idx),
            )

        conn.execute("DELETE FROM fotocopias_mes WHERE mes = ?", (mes,))
        for f in fotocopias:
            conn.execute(
                "INSERT INTO fotocopias_mes (mes, descripcion, monto) VALUES (?, ?, ?)",
                (mes, f["descripcion"], float(f["monto"])),
            )

    return jsonify({"ok": True, "mensaje": f"Mes {mes} guardado correctamente"})


if __name__ == "__main__":
    init_db()
    app.run(debug=True)