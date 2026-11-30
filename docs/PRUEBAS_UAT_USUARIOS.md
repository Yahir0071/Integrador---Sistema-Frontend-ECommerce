# Registro de Pruebas de Usabilidad y Aceptación (UAT) — E-Commerce Comercial Nova

**Proyecto:** Integrador — Sistema Frontend E-Commerce (`Grupo06-Ecommerce`)  
**Alcance:** Pruebas funcionales y de usabilidad realizadas por **5 usuarios externos** (personas ajenas al equipo de desarrollo y de perfiles/carreras distintas a Ingeniería de Sistemas/Software).  
**URL evaluada:** `https://integrador.yutipifree.win/`  
**Fecha de ejecución:** 29/11/2026

---

## 1. Participantes Evaluadores

| Código | Nombre / Iniciales | Perfil / Carrera / Ocupación | Dispositivo utilizado | Fecha |
| :---: | :--- | :--- | :--- | :---: |
| **U1** | **Julio S.** | Docente (Evaluador externo) | PC | 29/11/2026 |
| **U2** | **Leonardo A.** | Estudiante de Ing. de Minas | Celular | 29/11/2026 |
| **U3** | **Delia S.** | Persona adulta mayor (Cliente potencial) | Celular / PC | 29/11/2026 |
| **U4** | **Ariana C.** | Postulante / Preparándose para la universidad | Celular / PC | 29/11/2026 |
| **U5** | **Estafanny R.** | Evaluadora externa | Celular / PC | 29/11/2026 |

---

## 2. Escenarios Evaluados

| ID | Tarea solicitada al usuario | Criterio de éxito |
| :---: | :--- | :--- |
| **T1** | Explorar la portada, buscar un producto o filtrar por categoría | Identifica de qué trata la tienda y encuentra el producto |
| **T2** | Registrarse como cliente nuevo en `/registro` | Completa el formulario sin errores bloqueantes |
| **T3** | Agregar productos al carrito y ajustar cantidades | Visualiza correctamente subtotal y unidades |
| **T4** | Confirmar pedido en `/checkout` y revisar instrucciones de pago | Genera el pedido y ubica el QR de pago |
| **T5** | Adjuntar comprobante y verificar el estado del pedido | Sube la imagen y comprende el flujo de verificación |

---

## 3. Matriz de Resultados y Retroalimentación Real

Leyenda: **✅ Logrado solo** · **⚠️ Logrado con observación / fricción** · **❌ No logrado**

| Evaluador | T1 | T2 | T3 | T4 | T5 | Observaciones / Comentarios reales recogidos |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **U1 — Julio S.** *(Docente)* | ⚠️ | ✅ | ✅ | ✅ | ✅ | *"Para que sea intuitivo debe haber iconos e imágenes que ayuden a entender de manera rápida dónde está cada cosa que quiero hacer; hay mucho texto explicativo y falta de iconos e imágenes."* |
| **U2 — Leonardo A.** *(Ing. Minas)* | ⚠️ | ✅ | ✅ | ✅ | ✅ | Reportó que en la versión móvil aparecían **dos imágenes duplicadas de la canasta** en la portada (captura móvil). |
| **U3 — Delia S.** *(Adulta mayor)* | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | Indicó que el flujo de **verificación de pagos** resulta un poco engorroso para un usuario adulto mayor. |
| **U4 — Ariana C.** *(Preuniversitaria)* | ⚠️ | ✅ | ✅ | ✅ | ✅ | Comentó que el funcionamiento está bien, pero sentía que **"le faltaba vida a la página"** a nivel visual. |
| **U5 — Estafanny R.** *(Externa)* | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | Coincidió en que la parte de **verificación de pago** se percibe un poco molesta / larga. |

---

## 4. Acciones Correctivas Aplicadas y Plan de Mejora

| Hallazgo (UAT) | Reportado por | Acción aplicada / Propuesta | Estado |
| :--- | :--- | :--- | :---: |
| **Falta de íconos, imágenes reales y "vida" en la portada** | U1 (Julio S.), U4 (Ariana C.) | Renovación visual de la portada con fotografías reales de productos, vitrina de marcas e iconografía vectorial SVG (`0b21507`). | ✅ Implementado |
| **Imágenes duplicadas en portada móvil** | U2 (Leonardo A.) | Eliminación de las ilustraciones SVG duplicadas (`hero-desktop.svg` / `hero-mobile.svg`) en `home.page.js` (`0b21507`). | ✅ Implementado |
| **Fricción percibida en la verificación manual de pago** | U3 (Delia S.), U5 (Estafanny R.) | Se mantiene la verificación manual por alcance académico (sin pasarela real), simplificando guías paso a paso y mensajes claros en `checkout.page.js` y `order-detail.page.js`. Como mejora futura: integración con pasarela de pago automática. | 📋 Documentado / Guiado |
| **Edición de datos del cliente** | Mejora funcional | Implementación de la vista **Mi perfil** (`/perfil`) con diseño responsivo y actualización segura vía `PUT /api/auth/me` (`efb2aaa`). | ✅ Implementado |

---

## 5. Conclusión de las Pruebas UAT
La evaluación con los 5 usuarios externos permitió validar que el flujo completo de compra funciona de extremo a extremo y, al mismo tiempo, detectar oportunidades concretas de mejora en claridad visual (portada con productos reales e íconos, eliminación de duplicados en móvil) y en la experiencia de pago, las cuales ya fueron atendidas y documentadas en el repositorio.
