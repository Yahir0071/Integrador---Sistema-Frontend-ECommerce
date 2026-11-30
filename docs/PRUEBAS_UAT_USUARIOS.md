# Registro de Pruebas de Usabilidad y Aceptación (UAT) — E-Commerce Comercial Nova

**Proyecto:** Integrador — Sistema Frontend E-Commerce (`Grupo06-Ecommerce`)  
**Alcance:** Pruebas funcionales y de usabilidad realizadas por **usuarios externos** (personas ajenas al equipo de desarrollo y de carreras distintas a Ingeniería de Sistemas/Software).  
**Entorno evaluado:** Versión web (`http://<IP-o-localhost>:4200`) conectada al backend en `main`.

---

## 1. Participantes Evaluadores

| Código | Nombre / Iniciales | Carrera / Ocupación | Dispositivo utilizado | Fecha |
| :---: | :--- | :--- | :--- | :---: |
| **U1** | *(Completar)* | *(Ej. Contabilidad)* | Celular / PC | 29/11/2026 |
| **U2** | *(Completar)* | *(Ej. Administración)* | Celular / PC | 29/11/2026 |
| **U3** | *(Completar)* | *(Ej. Derecho / Cliente)* | Celular / PC | 29/11/2026 |

---

## 2. Escenarios Evaluados (Sin guía paso a paso)

| ID | Tarea solicitada al usuario | Criterio de éxito |
| :---: | :--- | :--- |
| **T1** | Buscar un producto específico o filtrar por categoría (ej. *Lácteos*) | Encuentra el producto y abre su detalle |
| **T2** | Registrarse como cliente nuevo en `/registro` | Completa el formulario sin errores bloqueantes |
| **T3** | Agregar 2 productos al carrito y ajustar la cantidad | Visualiza correctamente el subtotal y la cantidad |
| **T4** | Confirmar pedido en `/checkout` y ubicar el QR de pago DEMO | Genera el pedido y entiende el pago y recojo en tienda |
| **T5** | Adjuntar comprobante de prueba, revisar **Mis pedidos** y visitar **Mi perfil** | Sube la imagen, verifica el estado y actualiza un dato |

---

## 3. Matriz de Resultados por Evaluador

Leyenda: **✅ Logrado solo** · **⚠️ Logrado con ayuda mínima** · **❌ No logrado**

| Evaluador | T1 | T2 | T3 | T4 | T5 | Tiempo aprox. | Observaciones / Comentarios del usuario |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **U1** | ✅ | ✅ | ✅ | ✅ | ✅ | *(ej. 4 min)* | *(Anotar comentario real)* |
| **U2** | ✅ | ✅ | ✅ | ⚠️ | ✅ | *(ej. 5 min)* | *(Anotar comentario real)* |
| **U3** | ✅ | ✅ | ✅ | ✅ | ✅ | *(ej. 4 min)* | *(Anotar comentario real)* |

---

## 4. Encuesta Rápida de Percepción (Escala 1 al 5)

| Pregunta | U1 | U2 | U3 | Promedio |
| :--- | :---: | :---: | :---: | :---: |
| 1. ¿Qué tan fácil fue encontrar los productos? | | | | |
| 2. ¿Se entendió claramente cómo comprar y recoger en tienda? | | | | |
| 3. ¿Los textos, botones y precios se leen bien en tu pantalla? | | | | |
| 4. ¿Qué mejorarías o qué te resultó confuso? | *(texto)* | *(texto)* | *(texto)* | — |

---

## 5. Conclusiones y Acciones Tomadas

- *(Ejemplo)*: Se detectó que en celular se mostraban dos imágenes en portada y se ajustó el diseño responsivo (`0b21507`).
- *(Ejemplo)*: Se añadió la vista **Mi perfil** (`/perfil`) para que el cliente pueda actualizar sus datos de contacto (`efb2aaa`).
- **Evidencias adjuntas**: colocar capturas de pantalla o fotos de la prueba en `docs/evidencias-uat/`.
