# RunSync Precision

Progressive Web App (PWA) mobile-first diseñada para corregir y recalcular con rigor fisiológico los pasos, la distancia y el gasto calórico de smartwatches genéricos (**Tuyoma**) gestionados con **OnWear Pro**.

🌐 **App en vivo (PWA):** [https://enjerr.github.io/enjerr-smartwatch-solutions/](https://enjerr.github.io/enjerr-smartwatch-solutions/)

---

## Instalación en el móvil

- **Android (Google Chrome):** abre el enlace, pulsa el menú **⋮** (arriba a la derecha) y selecciona **"Instalar aplicación"** (o *"Añadir a la pantalla de inicio"*).
- **iPhone / iOS (Safari):** abre el enlace en Safari, pulsa **Compartir** y selecciona **"Añadir a pantalla de inicio"**.

---

## Cómo usar y sincronizar con tu smartwatch (Tuyoma / OnWear Pro)

Los relojes genéricos como Tuyoma utilizan un protocolo Bluetooth cerrado para su historial en OnWear Pro, por lo que la app se sincroniza en 3 pasos sencillos:

### 1. Calibración inicial (solo 1 vez, 5 minutos)
1. En **RunSync Precision**, ve a la pestaña **Perfil** → **Asistente de Calibración de 1 km**.
2. Camina **1.00 km real** (puedes medirlo con el GPS del móvil) y mira cuántos pasos sumó el reloj **Tuyoma**.
3. Introduce ese número y pulsa **Aplicar Calibración**. Con eso queda guardado el multiplicador exacto para corregir el error de tu reloj automáticamente.

### 2. Cuando salgas a correr (Pestaña *Running GPS*)
1. En Android (Chrome), puedes pulsar **"Conectar reloj (BLE Heart Rate)"**:
   - Si tu modelo Tuyoma tiene abierto el estándar Bluetooth `0x180D`, RunSync leerá tus pulsaciones en vivo.
   - Si Tuyoma bloquea ese servicio, la app te avisará sin fallar y medirá la carrera usando el **GPS de precisión del móvil**.
2. Al terminar y pulsar **Finalizar**, abre **OnWear Pro**, mira la **FC media**, **pasos** y **calorías** que marcó el reloj, y escríbelos en el resumen para obtener las calorías reales (ecuación de Keytel) y el % de error del reloj.

### 3. En el trabajo / día a día (Pestaña *Corrector* — 15 segundos al final del día)
1. Abre **OnWear Pro** al terminar tu jornada y mira los **pasos** del día (y si quieres, tu **FC media** y las **calorías** que decía el reloj).
2. Entra en **Corrector** → modo **Trabajo / Diario**, escribe esos datos y pulsa **Guardar en historial**.
3. *(Opcional)* Si tienes **OnWear Pro** conectado a **Google Fit / Health Connect** y exportas tus datos en `.csv`, puedes importarlos de golpe en **Corrector → Importar archivos CSV / JSON**.

---

## Motor Biomecánico y Fisiológico (`src/utils/calculations.ts`)

- **TMB:** Fórmula de Mifflin-St Jeor.
- **FC Máxima:** Fórmula de Tanaka (`208 - 0.7 * edad`, editable).
- **Distancia Real:**
  - *Caminar / Trabajo:* `pasos_corregidos * (altura_m * factor_zancada)` (`0.413` por defecto).
  - *Running GPS:* Distancia Haversine con filtro anti-ruido (descarta precisión `> 25 m` y saltos `> 15 m/s`).
  - *Running Manual:* Zancada dinámica según ritmo o configurable.
- **Calorías Reales:** Ecuación de **Keytel et al.** cuando hay frecuencia cardíaca media, o gasto neto por **METs** (Compendium of Physical Activities) cuando no hay FC.

---

## Desarrollo local

```bash
npm install
npm run dev
npm run build
```
