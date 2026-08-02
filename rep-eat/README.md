# Recetario

Cuaderno personal de recetas y ranking de restaurantes, auto-alojado en una Raspberry Pi.
Para uso privado (tú y tu pareja), accesible desde el iPhone como PWA.

- **Recetas**: guarda la receta y registra cada vez que la cocinas con su nota (1–10),
  comentarios y **mejoras para la próxima**. La "bitácora" muestra cómo evoluciona.
- **Restaurantes**: registra cada visita con nota, platos, precio y comentarios.
  El ranking se ordena solo por la media (o por una nota "top" que pongáis a mano).
- **Fotos** en cada intento y cada visita (se comprimen al subir para ahorrar espacio).

Stack: Node + Fastify + SQLite en el backend; PWA en HTML/CSS/JS sin framework ni build.

---

## 1. Probarlo en tu ordenador

Necesitas Node 20 o superior.

```bash
npm install
npm start
```

Abre <http://localhost:3000>. Los datos se guardan en `./data` por defecto.

---

## 2. Subirlo a GitHub (desde tu ordenador)

Ya viene inicializado como repositorio git con un primer commit. Crea un repo **vacío**
en GitHub (sin README) y luego:

```bash
git remote add origin git@github.com:TU_USUARIO/recetario.git
git branch -M main
git push -u origin main
```

> Si usas HTTPS en vez de SSH, la URL es `https://github.com/TU_USUARIO/recetario.git`.
> `node_modules/` y `data/` están en `.gitignore`, así que no se suben (bien: se instalan/crean en la Pi).

---

## 3. Instalarlo en la Raspberry Pi 4

### 3.1 Node

```bash
# Instala Node 20 LTS (repos de NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version
```

### 3.2 Datos en un SSD (recomendado)

Las tarjetas SD se corrompen con el uso. Guarda la base de datos y las fotos en un
SSD/USB para no perder nada:

```bash
# Suponiendo que el SSD está montado en /mnt/ssd
sudo mkdir -p /mnt/ssd/recetario-data
sudo chown $USER:$USER /mnt/ssd/recetario-data
```

### 3.3 Descargar el proyecto y arrancar

```bash
cd ~
git clone git@github.com:TU_USUARIO/recetario.git
cd recetario
npm install --omit=dev      # compila better-sqlite3 y sharp para ARM (puede tardar un poco)
DATA_DIR=/mnt/ssd/recetario-data npm start
```

> Si `npm install` falla al compilar, instala las herramientas de build:
> `sudo apt-get install -y build-essential python3`

Comprueba desde el móvil (misma wifi): `http://IP_DE_LA_PI:3000`.

### 3.4 Que arranque sola (systemd)

Para que la app se levante al encender la Pi y se reponga si se cae:

```bash
sudo cp deploy/recetario.service /etc/systemd/system/
sudo nano /etc/systemd/system/recetario.service   # revisa User, WorkingDirectory y DATA_DIR
sudo systemctl daemon-reload
sudo systemctl enable --now recetario
sudo systemctl status recetario
```

### 3.5 Actualizar en el futuro

Cuando cambies algo, `git push` desde tu ordenador y en la Pi:

```bash
cd ~/recetario
git pull
npm install --omit=dev      # solo si cambiaron dependencias
sudo systemctl restart recetario
```

---

## 4. Acceso desde fuera de casa (Tailscale)

Para registrar un restaurante *estando allí*, sin abrir puertos del router:

1. Crea una cuenta en [tailscale.com](https://tailscale.com) (gratis para uso personal).
2. Instala Tailscale en la Pi: `curl -fsSL https://tailscale.com/install.sh | sh` y `sudo tailscale up`.
3. Instala la app **Tailscale** en el iPhone e inicia sesión con la misma cuenta.
4. La Pi tendrá un nombre tipo `raspberrypi.tu-red.ts.net`. Accede a
   `http://raspberrypi.tu-red.ts.net:3000` desde el móvil, estés donde estés.

### HTTPS (para que la PWA y la cámara funcionen del todo)

iOS pide HTTPS para instalar bien la PWA y usar la cámara desde la web. La forma más
fácil es **Tailscale Serve**, que te da un HTTPS con certificado válido sin configurar nada:

```bash
sudo tailscale serve --bg 3000
```

Eso publica la app en `https://raspberrypi.tu-red.ts.net` (sin puerto). Usa esa URL en el iPhone.

---

## 5. Instalar la app en el iPhone (PWA)

1. Abre la URL (la de Tailscale con `https://`) en **Safari**.
2. Toca el botón **Compartir** → **Añadir a pantalla de inicio**.
3. Aparece un icono como el de cualquier app. Al abrirlo va a pantalla completa.

No hace falta App Store ni cuenta de desarrollador de Apple.

---

## 6. Copias de seguridad (hazlo desde el día uno)

`deploy/backup.sh` copia la base de datos (de forma consistente) y las fotos a otro sitio.

```bash
chmod +x deploy/backup.sh
DATA_DIR=/mnt/ssd/recetario-data ./deploy/backup.sh /mnt/backup/recetario
```

Prográmalo a diario con cron (`crontab -e`):

```
0 3 * * * DATA_DIR=/mnt/ssd/recetario-data /home/pi/recetario/deploy/backup.sh /mnt/backup/recetario >> /home/pi/backup.log 2>&1
```

Para una copia continua fuera de casa, mira también [Litestream](https://litestream.io),
que replica el archivo SQLite en tiempo real a otro disco o a la nube.

---

## Estructura

```
recetario/
├── server/
│   ├── server.js        arranque de Fastify
│   ├── db.js            abre SQLite y crea el esquema
│   ├── schema.sql       tablas
│   └── routes/          recetas, restaurantes, fotos
├── public/              la PWA (index.html, app.js, styles.css, sw.js, manifest, iconos)
├── deploy/              servicio systemd + script de backup
└── data/                (se crea sola; base de datos + fotos — NO se sube a git)
```

## Ideas para más adelante

Lista de la compra generada desde los ingredientes · buscador y filtros por etiqueta ·
histórico de la nota media en el tiempo · exportar una receta a PDF.
