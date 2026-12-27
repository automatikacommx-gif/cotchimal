# Respaldo Completo de Arquitectura, Contenidos y Activos - Automatika.com.mx

> **Fecha de Extracción:** Octubre 2026  
> **Origen:** `https://automatika.com.mx` (Sitio en Producción - WordPress 6.8 + Elementor 3.28)  
> **Propósito:** Base de conocimiento unificada, auditoría de arquitectura de información y especificación técnica para el rediseño UI/UX y la integración de automatizaciones vía n8n.

---

## 1. Resumen Ejecutivo y Metadatos del Sitio

- **Dominio:** `automatika.com.mx`
- **Stack Tecnológico:**
  - **CMS:** WordPress 6.8
  - **Constructor Visual:** Elementor Pro 3.28 + ElementsKit / MetForm
  - **Servidor Web & Caché:** LiteSpeed Web Server con LSCache plugin
  - **E-commerce:** WooCommerce
  - **Total de Páginas Rastreadas:** 16
  - **Total de Preguntas Frecuentes (FAQs Oficiales):** 25
  - **Entradas de Blog:** 0 entradas publicadas (Sitio enfocado en servicios y landings)

### Inventario de Páginas y Enlaces

| ID | Título de Página | Slug | URL | Estado |
| :---: | :--- | :--- | :--- | :---: |
| 192 | Inicio | `inicio` | [Ver Enlace](https://automatika.com.mx/) | `publish` |
| 213 | Quienes somos | `quienes-somos` | [Ver Enlace](https://automatika.com.mx/quienes-somos/) | `publish` |
| 210 | Servicios | `servicios` | [Ver Enlace](https://automatika.com.mx/servicios/) | `publish` |
| 524 | Diseño Web Automatizado | `diseno-web-automatizado` | [Ver Enlace](https://automatika.com.mx/diseno-web-automatizado/) | `publish` |
| 201 | Precios | `precios` | [Ver Enlace](https://automatika.com.mx/precios/) | `publish` |
| 207 | Projectos | `projectos` | [Ver Enlace](https://automatika.com.mx/projectos/) | `publish` |
| 204 | Equipo | `equipo` | [Ver Enlace](https://automatika.com.mx/equipo/) | `publish` |
| 198 | Contacto | `contacto` | [Ver Enlace](https://automatika.com.mx/contacto/) | `publish` |
| 609 | Agenda tu llamada | `agenda-tu-llamada` | [Ver Enlace](https://automatika.com.mx/agenda-tu-llamada/) | `publish` |
| 694 | Tienda | `tienda` | [Ver Enlace](https://automatika.com.mx/tienda/) | `publish` |
| 695 | Carrito | `carrito` | [Ver Enlace](https://automatika.com.mx/carrito/) | `publish` |
| 696 | Finalizar compra | `finalizar-compra` | [Ver Enlace](https://automatika.com.mx/finalizar-compra/) | `publish` |
| 697 | Mi cuenta | `mi-cuenta` | [Ver Enlace](https://automatika.com.mx/mi-cuenta/) | `publish` |
| 189 | Términos y Condiciones | `terminos-y-condiciones` | [Ver Enlace](https://automatika.com.mx/terminos-y-condiciones/) | `publish` |
| 186 | Politica de privacidad | `politica-privacidad` | [Ver Enlace](https://automatika.com.mx/politica-privacidad/) | `publish` |
| 698 | Política de devoluciones y reembolsos | `refund_returns` | [Ver Enlace](https://automatika.com.mx/?page_id=698) | `draft` |

---

## 2. Arquitectura Global (Header y Footer)

### 2.1. Barra de Navegación Global (Header - Plantilla Elementor ID: 217)

- **Comportamiento:** Fijo en parte superior (*Sticky Header*), fondo blanco sólido (`#FFFFFF`) con sombra sutil de separación (`box-shadow: 0 2px 10px rgba(0,0,0,0.08)`).
- **Logotipo Principal:**
  - URL del activo: `https://automatika.com.mx/wp-content/uploads/2025/08/logo-pq-automatika.png`
  - Dimensiones: 154px ancho × 40px alto.
  - Estilo: Colores originales corporativos (Isotipo naranja y tipografía corporativa oscura intacta).
- **Menú de Navegación:**
  1. **Inicio:** `https://automatika.com.mx/`
  2. **Quiénes somos:** `https://automatika.com.mx/quienes-somos/`
  3. **Servicios:** `https://automatika.com.mx/servicios/`
  4. **Contacto:** `https://automatika.com.mx/contacto/`
- **Llamada a la Acción (CTA) de Cabecera:**
  - **Texto:** `Consultoría Estratégica GRATIS`
  - **Destino:** `https://automatika.com.mx/contacto/` (Alternativa: `https://automatika.com.mx/agenda-tu-llamada/`)

---

### 2.2. Pie de Página Global (Footer - Plantilla Elementor ID: 224)

- **Fondo:** Oscuro corporativo (#0B0F19).
- **Lema / Propuesta:** "Automatizamos tu negocio para vender 24/7 con Inteligencia Artificial y diseño de alto impacto."
- **Banner de Cierre (Pre-Footer CTA):**
  - Titular: *"¿Listo para transformar tu negocio?"*
  - Botón: `Comenzar un Proyecto` &rarr; `https://automatika.com.mx/contacto/`
- **Datos de Contacto Centrales:**
  - **Teléfono / WhatsApp:** `+(52) 722 419 2062`
  - **Correo Principal:** `proyectos@automatika.com.mx`
  - **Correo de Soporte:** `soporte@automatika.com.mx`
  - **Ubicación:** *"Nube Digital, IA Global Cloud — Presencia global, base de operaciones en Toluca / Estado de México"*.
- **Enlaces Rápidos de Pie de Página:**
  - [Inicio](https://automatika.com.mx/)
  - [Quiénes somos](https://automatika.com.mx/quienes-somos/)
  - [Servicios](https://automatika.com.mx/servicios/)
  - [Precios](https://automatika.com.mx/precios/)
  - [Proyectos](https://automatika.com.mx/projectos/)
  - [Equipo](https://automatika.com.mx/equipo/)
  - [Contacto](https://automatika.com.mx/contacto/)
- **Enlaces Legales:**
  - [Política de Privacidad](https://automatika.com.mx/politica-privacidad/)
  - [Términos y Condiciones](https://automatika.com.mx/terminos-y-condiciones/)
  - [Política de Devoluciones y Reembolsos](https://automatika.com.mx/refund_returns/)
- **Canales Sociales:**
  - **Facebook:** `https://www.facebook.com/automatika.com.mx`
  - **Instagram:** `https://www.instagram.com/automatika.com.mx/`
  - **WhatsApp Directo:** `https://wa.me/527224192062`

---

## 3. Extracción Detallada de Contenido por Página

### Inicio (ID: 192)

- **Slug:** `inicio`
- **URL Original:** [https://automatika.com.mx/](https://automatika.com.mx/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Web Automatizada
- **[H2]** Automatización empresarial
- **[H2]** Marketing IA
- **[H2]** Capacitación en IA
- **[H1]** Tu negocio,
- **[H1]** Trabajando y
- **[H1]** Vendiendo 24/7
- **[H6]** Atraemos clientes y optimizamos tu tiempo.
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H2]** Migración de hosting +++
- **[H2]** Refuerzo de seguridad +++
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H6]** Beneficios​
- **[H2]** ¿Por qué elegirnos?
- **[H3]** Más Ventas
- **[H3]** Menos Tiempo
- **[H3]** Mayor Alcance
- **[H3]** Control Total
- **[H6]** Servicios
- **[H2]** Webs que venden,
campañas que atraen
y automatizaciones
que no descansan.
- **[H3]** Diseño Web Automatizado
- **[H3]** E-commerce Inteligente
- **[H3]** Marketing Digital Automatizado
- **[H3]** Generación de Contenido
- **[H3]** Automatizaciones Empresariales
- **[H3]** Capacitación en IA
- **[H6]** Portafolio
- **[H2]** Ideas Hechas Realidad
- **[H6]** Proceso
- **[H2]** ¡Así es como nosotros trabajamos en equipo!
- **[H3]** Escuchamos tu idea
- **[H6]** 1
- **[H3]** Diseñamos la estrategia
- **[H6]** 2
- **[H3]** Implementamos y automatizamos
- **[H6]** 3
- **[H3]** Medimos y optimizamos
- **[H6]** 4
- **[H6]** Proyectos Recientes
- **[H2]** Ideas Hechas Realidad
- **[H2]** Tractodiesel.com.mx
- **[H6]** Proyecto
- **[H2]** Grupochimal.com.mx
- **[H6]** Editorial y diseño gráfico
- **[H6]** Testimonios
- **[H2]** dicen nuestros clientes
- **[H6]** Partner With 150 Brand+

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Sitios automatizados que venden y atienden 24/7, ahorrando tiempo y esfuerzo.

> **Bloque 2:**  
> E-commerce que gestiona pedidos, pagos y clientes de forma automática.

> **Bloque 3:**  
> Campañas inteligentes que atraen, segmentan y convierten clientes automáticamente.

> **Bloque 4:**  
> Ideas y textos listos para atraer y convertir, generado por inteligencia artificial.

> **Bloque 5:**  
> Flujos inteligentes que conectan herramientas y mejoran la productividad empresarial.

> **Bloque 6:**  
> Aprende a usar inteligencia artificial para optimizar procesos y resultados.

> **Bloque 7:**  
> Entendemos tus necesidades para crear soluciones digitales efectivas y personalizadas.

> **Bloque 8:**  
> Planificamos un camino claro con diseño, marketing y automatizaciones inteligentes.

> **Bloque 9:**  
> Llevamos a la realidad tu proyecto integrando flujos y procesos automáticos.

> **Bloque 10:**  
> Analizamos resultados y ajustamos estrategias para maximizar rendimiento y conversiones.

#### Botones y Llamadas a la Acción (CTAs)

| Texto del Botón | URL Destino |
| :--- | :--- |
| **Todos Nuestros Servicios** | `https://automatika.com.mx/servicios/` |
| **Solicitar Consultoría Gratuita** | `https://automatika.com.mx/contacto/` |
| **Todos los Proyectos** | `#` |

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/66a1f4a2bf3470c595b39b77_Mask-group-2-1-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/cursor_nrirj1-4-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Portrait-of-a-Young-Man-in-Glasses-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Smiling-Individual-in-Blazer-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Professional-Portrait-of-a-Man-2-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/diseno-grafico.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/e-commerce.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizacion-de-marketing.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/contenido.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizado.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/asistente-virtual.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-2.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Vector-3.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/tractodiesel.com_.mx-pq.webp`
- `https://automatika.com.mx/wp-content/uploads/2025/08/grupochimal.com_.mxpq_.webp`
- `https://automatika.com.mx/wp-content/uploads/2025/08/duck_v8y7dm-1-3-scaled-2-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Vector-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a2b6e28abf24cb8786c_client-logo-01-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a2b60d6f6a3e92dc415_client-logo-02-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a262b94c68a1528f163_client-logo-03-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a26bd8f3202ede63ad6_client-logo-04-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a243d7e98ae0ed43aaa_client-logo-05-1-1.png`

---

### Quienes somos (ID: 213)

- **Slug:** `quienes-somos`
- **URL Original:** [https://automatika.com.mx/quienes-somos/](https://automatika.com.mx/quienes-somos/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Automátika: creatividad y automatización para acelerar tu mundo digital.
- **[H2]** En Automatika nuestra misión es ayudar a empresas y emprendedores a crecer y optimizar su presencia digital mediante soluciones inteligentes, combinando diseño web atractivo, marketing automatizado y flujos de trabajo asistidos por IA. Buscamos simplificar procesos, generar resultados medibles y brindar herramientas que permitan a nuestros clientes enfocarse en lo que realmente importa: hacer crecer su negocio.
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H2]** Migración de hosting +++
- **[H2]** Refuerzo de seguridad +++
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H2]** Nuestra Base
- **[H2]** Disponibilidad
en VPS
gestionado
- **[H2]** clientes satisfechos felices
- **[H2]** Sitios web &
Landings
- **[H2]** flujos
automatizados
con n8n
- **[H6]** Comienza tu proyecto digital con nuestro proceso ágil y asistido por IA.
- **[H2]** ¿Por qué elegirnos?
- **[H3]** Diseño Web Moderno
- **[H6]** 1
- **[H3]** Marketing Digital Automatizado
- **[H6]** 2
- **[H3]** Planes y Paquetes
- **[H6]** 3
- **[H3]** Soporte Continuo Garantizado
- **[H6]** 4
- **[H3]** Automatizaciones Empresariales Inteligentes
- **[H6]** 5
- **[H3]** Compatibilidad Total Web
- **[H6]** 6
- **[H6]** Servicios
- **[H2]** Webs que venden,
campañas que atraen
y automatizaciones
que no descansan.
- **[H3]** Diseño Web Automatizado
- **[H3]** E-commerce Inteligente
- **[H3]** Marketing Digital Automatizado
- **[H3]** Generación de Contenido
- **[H3]** Automatizaciones Empresariales
- **[H3]** Capacitación en IA

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Nuestra visión es convertirnos en la agencia líder en transformación digital y automatización inteligente, reconocida por impulsar negocios de todas las industrias mediante tecnología innovadora, estrategias efectivas y experiencias digitales que conecten con clientes, incrementen la productividad y destaquen en un mundo cada vez más competitivo.

> **Bloque 2:**  
> Bienvenido a Automátika, donde la innovación y la tecnología se unen para acelerar la transformación digital de tu negocio. Nuestro Equipo de especialistas está comprometido en diseñar soluciones inteligentes que impulsan tu crecimiento y optimizan cada proceso.

> **Bloque 3:**  
> Bienvenido a Automatika — donde la creatividad se encuentra con la automatización para convertir tus ideas digitales en realidades poderosas. Nuestro equipo dedicado desarrolla soluciones a la medida que potencian el crecimiento empresarial, mejoran la experiencia del usuario y transforman proyectos en resultados que destacan en el mundo digital actual.

> **Bloque 4:**  
> Creamos sitios atractivos, responsivos y optimizados para convertir visitantes en clientes.

> **Bloque 5:**  
> Campañas inteligentes que funcionan 24/7 para atraer y fidelizar clientes.

> **Bloque 6:**  
> Opciones flexibles para cada negocio, con precios claros y sin sorpresas ocultas.

> **Bloque 7:**  
> Acompañamos tu proyecto después del lanzamiento, con actualizaciones y mejoras constantes.

> **Bloque 8:**  
> Optimizamos tus procesos con flujos digitales que ahorran tiempo y reducen costos.

> **Bloque 9:**  
> Funciona perfectamente en cualquier dispositivo, navegador y plataforma digital.

> **Bloque 10:**  
> Sitios automatizados que venden y atienden 24/7, ahorrando tiempo y esfuerzo.

> **Bloque 11:**  
> E-commerce que gestiona pedidos, pagos y clientes de forma automática.

> **Bloque 12:**  
> Campañas inteligentes que atraen, segmentan y convierten clientes automáticamente.

> **Bloque 13:**  
> Ideas y textos listos para atraer y convertir, generado por inteligencia artificial.

> **Bloque 14:**  
> Flujos inteligentes que conectan herramientas y mejoran la productividad empresarial.

> **Bloque 15:**  
> Aprende a usar inteligencia artificial para optimizar procesos y resultados.

#### Listas de Características / Viñetas

- Innovación Automática
- Eficiencia Creativa
- Impacto Digital
- Crecimiento contínuo

#### Botones y Llamadas a la Acción (CTAs)

| Texto del Botón | URL Destino |
| :--- | :--- |
| **Request a Project** | `#` |
| **Todos Nuestros Servicios** | `#` |
| **Solicitar Consultoría Gratuita** | `#` |

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/grupochimal.com_.mxpq_.webp`
- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/tractodiesel.com_.mx-pq.webp`
- `https://automatika.com.mx/wp-content/uploads/2025/08/diseno-grafico.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/e-commerce.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizacion-de-marketing.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/contenido.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizado.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/asistente-virtual.png`

---

### Servicios (ID: 210)

- **Slug:** `servicios`
- **URL Original:** [https://automatika.com.mx/servicios/](https://automatika.com.mx/servicios/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H6]** Inicio
- **[H6]** Servicios
- **[H2]** Nuestros Servicios
- **[H3]** Diseño Web Automatizado
- **[H3]** E-commerce Inteligente
- **[H3]** Marketing Digital Automatizado
- **[H3]** Generación de Contenido
- **[H3]** Automatizaciones Empresariales
- **[H3]** Capacitación en IA
- **[H6]** Comienza tu proyecto digital con nuestro proceso ágil y asistido por IA.
- **[H2]** ¿Por qué elegirnos?
- **[H3]** Diseño Web Moderno
- **[H6]** 1
- **[H3]** Marketing Digital Automatizado
- **[H6]** 2
- **[H3]** Planes y Paquetes
- **[H6]** 3
- **[H3]** Soporte Continuo Garantizado
- **[H6]** 4
- **[H3]** Automatizaciones Empresariales Inteligentes
- **[H6]** 5
- **[H3]** Compatibilidad Total Web
- **[H6]** 6

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Sitios automatizados que venden y atienden 24/7, ahorrando tiempo y esfuerzo.

> **Bloque 2:**  
> E-commerce que gestiona pedidos, pagos, inventarios y clientes de forma automática.

> **Bloque 3:**  
> Campañas inteligentes que atraen, segmentan y convierten clientes automáticamente.

> **Bloque 4:**  
> Ideas y textos listos para atraer y convertir, generado por inteligencia artificial.

> **Bloque 5:**  
> Flujos inteligentes que conectan herramientas y mejoran la productividad empresarial.

> **Bloque 6:**  
> Aprende a usar inteligencia artificial para optimizar tus procesos y resultados.

> **Bloque 7:**  
> Creamos sitios atractivos, responsivos y optimizados para convertir visitantes en clientes.

> **Bloque 8:**  
> Campañas inteligentes que funcionan 24/7 para atraer y fidelizar clientes.

> **Bloque 9:**  
> Opciones flexibles para cada negocio, con precios claros y sin sorpresas ocultas.

> **Bloque 10:**  
> Acompañamos tu proyecto después del lanzamiento, con actualizaciones y mejoras constantes.

> **Bloque 11:**  
> Optimizamos tus procesos con flujos digitales que ahorran tiempo y reducen costos.

> **Bloque 12:**  
> Funciona perfectamente en cualquier dispositivo, navegador y plataforma digital.

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/diseno-grafico.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/e-commerce.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizacion-de-marketing.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/contenido.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/automatizado.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/asistente-virtual.png`

---

### Diseño Web Automatizado (ID: 524)

- **Slug:** `diseno-web-automatizado`
- **URL Original:** [https://automatika.com.mx/diseno-web-automatizado/](https://automatika.com.mx/diseno-web-automatizado/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Servicio Web Automatizado para Impulsar tu Negocio
- **[H1]** Transformamos tu negocio con soluciones web automatizadas inteligentes y eficientes.
- **[H6]** Atraemos clientes y optimizamos tu tiempo.
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H2]** Migración de hosting +++
- **[H2]** Refuerzo de seguridad +++
- **[H2]** Diseño Web +++
- **[H2]** Soporte 24/7 +++
- **[H2]** E-commerce Inteligente +++
- **[H2]** Marketing Digital Automatizado +++
- **[H2]** Diseño Web Automatizado +++
- **[H2]** Desarrollo +++
- **[H2]** Rediseño y Optimización +++
- **[H2]** Blog inteligente +++
- **[H2]** Automatizaciones con IA +++
- **[H2]** Generación de contenido +++
- **[H2]** Auditoría +++
- **[H2]** Expertos en Wordpress +++
- **[H2]** Chatbots IA +++
- **[H2]** Formularios Inteligentes +++
- **[H2]** Optimización de procesos +++
- **[H2]** UX/UI +++
- **[H2]** Posicionamiento SEO +++
- **[H6]** Comienza tu proyecto digital con nuestro proceso ágil y asistido por IA.
- **[H2]** Transforma tu Empresa con Automatización Web Inteligente
- **[H3]** Ahorra tiempo y reduce errores
- **[H6]** 1
- **[H3]** Mejora la experiencia del cliente
- **[H6]** 2
- **[H3]** Escala tu negocio sin aumentar costes
- **[H6]** 3

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Ahorra tiempo y reduce errores
> 
> Con procesos 100% automatizados, elimina tareas repetitivas y minimiza la posibilidad de fallos humanos.

> **Bloque 2:**  
> Ofrece respuestas rápidas y precisas, personalizando la interacción y aumentando la satisfacción de tus clientes.

> **Bloque 3:**  
> Crece de manera sostenible, optimizando recursos y sin necesidad de invertir en grandes infraestructuras adicionales.

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/66a1f4a2bf3470c595b39b77_Mask-group-2-1-1-1.png`

---

### Precios (ID: 201)

- **Slug:** `precios`
- **URL Original:** [https://automatika.com.mx/precios/](https://automatika.com.mx/precios/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Premium Quality With Affordability & Flexibility
- **[H2]** $1,650
- **[H6]** 10-day delivery
- **[H2]** Basic Package
- **[H2]** $2,200
- **[H6]** 15-day delivery
- **[H2]** Standard Package
- **[H6]** Popular
- **[H2]** $4,200
- **[H6]** 22-day delivery
- **[H2]** Premium Package
- **[H2]** $1,650
- **[H6]** 10-day delivery
- **[H2]** Basic Package
- **[H2]** $2,200
- **[H6]** 15-day delivery
- **[H2]** Standard Package
- **[H6]** Popular
- **[H2]** $4,200
- **[H6]** 22-day delivery
- **[H2]** Premium Package
- **[H2]** $1,650
- **[H6]** 10-day delivery
- **[H2]** Basic Package
- **[H2]** $2,200
- **[H6]** 15-day delivery
- **[H2]** Standard Package
- **[H6]** Popular
- **[H2]** $4,200
- **[H6]** 22-day delivery
- **[H2]** Premium Package
- **[H2]** $1,650
- **[H6]** 10-day delivery
- **[H2]** Basic Package
- **[H2]** $2,200
- **[H6]** 15-day delivery
- **[H2]** Standard Package
- **[H6]** Popular
- **[H2]** $4,200
- **[H6]** 22-day delivery
- **[H2]** Premium Package

#### Listas de Características / Viñetas

- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Design Documentation
- UX copywriting
- UX copywriting
- PWA Support
- UX copywriting
- Logo and Branding
- AI brand photoshoot
- Color theme support
- Multilingual support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Design Documentation
- UX copywriting
- UX copywriting
- PWA Support
- UX copywriting
- Logo and Branding
- AI brand photoshoot
- Color theme support
- Multilingual support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Design Documentation
- UX copywriting
- UX copywriting
- PWA Support
- UX copywriting
- Logo and Branding
- AI brand photoshoot
- Color theme support
- Multilingual support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Unlimited Revisions
- Design Documentation
- UX copywriting
- Post Development QA
- PWA Support
- Analytics setup
- Webflow/Framer Development
- Domain & hosting setup
- Content uploading support
- UX research
- Lo-fi wireframing
- High-fidelity designs
- Figma Prototype
- Graphic Assets
- Design Style Guide
- Design System
- Developer Handoff
- Design Documentation
- UX copywriting
- UX copywriting
- PWA Support
- UX copywriting
- Logo and Branding
- AI brand photoshoot
- Color theme support
- Multilingual support

#### Botones y Llamadas a la Acción (CTAs)

| Texto del Botón | URL Destino |
| :--- | :--- |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |
| **Book a Call** | `#` |

---

### Projectos (ID: 207)

- **Slug:** `projectos`
- **URL Original:** [https://automatika.com.mx/projectos/](https://automatika.com.mx/projectos/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H6]** Home
- **[H6]** Projects
- **[H2]** Recent Projects
- **[H2]** Bushbuck
- **[H6]** Project
- **[H2]** Homier - Real Estate
- **[H6]** Real Estate
- **[H2]** Taping Website
- **[H6]** Website
- **[H2]** Bushbuck
- **[H6]** Capital
- **[H2]** Pixelcraft solutions
- **[H6]** Advertising
- **[H2]** Byteblaze media
- **[H6]** Marketing
- **[H6]** Portfolio
- **[H2]** Featurd Portfolio Projects

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/Rectangle-87-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/image-4-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Rectangle-88-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/image-5-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/image-16-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/image-17-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-2.png`

---

### Equipo (ID: 204)

- **Slug:** `equipo`
- **URL Original:** [https://automatika.com.mx/equipo/](https://automatika.com.mx/equipo/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H6]** Home
- **[H6]** Team
- **[H2]** Our Experts
- **[H3]** Emma Grace
- **[H3]** Liam Rose
- **[H3]** Ethan Wood
- **[H3]** Noah Gary
- **[H3]** Jhone Doe
- **[H3]** Jenny lion
- **[H6]** Testimonials
- **[H2]** Clients Say
- **[H6]** Partner With 150 Brand+

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Lead Designer

> **Bloque 2:**  
> Brand Strategist

> **Bloque 3:**  
> SEO Consultant

> **Bloque 4:**  
> UX Specialist

> **Bloque 5:**  
> Art Director

> **Bloque 6:**  
> Product Designer

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/Thoughtful-Young-Woman-1-2.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Sophisticated-Portrait-of-a-Man-1-2-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Elegant-Woman-Portrait-2-1-2.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Thoughtful-Young-Woman-1-1-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Casual-Elegance-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Cheerful-Man-in-Blazer-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/duck_v8y7dm-1-3-scaled-2-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Vector-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a2b6e28abf24cb8786c_client-logo-01-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a2b60d6f6a3e92dc415_client-logo-02-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a262b94c68a1528f163_client-logo-03-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a26bd8f3202ede63ad6_client-logo-04-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/677e6a243d7e98ae0ed43aaa_client-logo-05-1-1.png`

---

### Contacto (ID: 198)

- **Slug:** `contacto`
- **URL Original:** [https://automatika.com.mx/contacto/](https://automatika.com.mx/contacto/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Conecta
- **[H2]** Hoy
- **[H2]** Ponte en contacto
Con Automátika
- **[H2]** Cuartel General
- **[H6]** Nube Digital, IA Global Cloud, 
Presencia global, base en México
- **[H2]** WhatsApp
- **[H6]** +(52) 722 419 2062
- **[H2]** Horario 24/7 IA
- **[H6]** Lun-Sáb: 9am – 6pm
- **[H6]** Domingo (IA assistant)
- **[H2]** E-mail
- **[H6]** proyectos@automatika.com.mx
soporte@automatika.com.mx

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> Ponte en contacto con nosotros para ver cómo podemos proteger su negocio hoy y en el futuro.

#### Estructura del Formulario de Contacto

- **Tipo de Widget:** MetForm / Contact Form 7 / Elementor Form
- **Campos Identificados:**
  1. `nombre` (Texto, Obligatorio) - *Placeholder: "Tu Nombre"*
  2. `apellido` (Texto, Obligatorio) - *Placeholder: "Tu Apellido"*
  3. `whatsapp` (Tel/Num, Obligatorio) - *Placeholder: "+52 ..."*
  4. `email` (Email, Obligatorio) - *Placeholder: "tu@empresa.com"*
  5. `servicio_interes` (Select Dropdown): Diseño Web Automatizado, E-commerce Inteligente, Marketing Digital, Generación de Contenido, SEO, Capacitación IA
  6. `mensaje` (Textarea) - *Placeholder: "Cuéntanos sobre tu proyecto o necesidades..."*
- **Botón de Envío:** "Enviar Mensaje" / "Solicitar Propuesta"
- **Notificación Actual:** `proyectos@automatika.com.mx`

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/65d7135b25952d6fe8de72c9_Vector-29-1-1.png`
- `https://automatika.com.mx/wp-content/uploads/2025/08/ia.webp`
- `https://automatika.com.mx/wp-content/uploads/2025/08/Group-161-1.png`

---

### Agenda tu llamada (ID: 609)

- **Slug:** `agenda-tu-llamada`
- **URL Original:** [https://automatika.com.mx/agenda-tu-llamada/](https://automatika.com.mx/agenda-tu-llamada/)
- **Estado:** `publish`

#### Integración de Agendamiento

- **Tipo:** Widget de Agendamiento Calendly / Cal.com incrustado (Iframe / Script).
- **Duración:** 20 Minutos.
- **Propósito:** Llamada de Diagnóstico y Consultoría Estratégica Gratuita.

#### Contenido del Editor Estándar (WordPress Content)

@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700&family=Open+Sans:wght@400;600&display=swap'); body { margin: 0; font-family: 'Open Sans', sans-serif; background: #FFFFFF; color: #111111; } .container { max-width: 1000px; /* Aumentado para que el calendario luzca mejor */ margin: 30px auto; padding: 20px; text-align: center; } h1 { font-family: 'Montserrat', sans-serif; font-size: 2.5rem; font-weight: 700; color: #1A1A2E; margin-bottom: 10px; } p.subtitle { font-size: 1.1rem; color: #444444; margin-bottom: 20px; max-width: 700px; margin-left: auto; margin-right: auto; } .benefits { display: inline-block; text-align: left; margin: 10px auto 30px auto; padding: 0; list-style: none; } .benefits li { margin: 8px 0; font-size: 1rem; font-weight: 600; color: #1A1A2E; } /* Contenedor del Calendario */ .calendly-box { margin-top: 20px; border: 1px solid #eeeeee; border-radius: 12px; overflow: hidden; box-shadow: 0px 10px 30px rgba(0,0,0,0.05); } .note { font-size: 0.9rem; color: #666666; margin-top: 20px; } /* Ajuste para móviles */ @media (max-width: 600px) { h1 { font-size: 1.8rem; } .container { padding: 10px; } } Agenda una llamada gratuita En esta llamada de 20 min revisamos tu proyecto, detectamos oportunidades y te damos recomendaciones personalizadas. ✔ Analizamos tu proyecto concreto ✔ Te damos recomendaciones de automatización ✔ Sin costos ocultos ni compromiso ✔ Profesionales con experiencia real ⚠️ Las citas son limitadas y asignadas por orden de solicitud.

---

### Tienda (ID: 694)

- **Slug:** `tienda`
- **URL Original:** [https://automatika.com.mx/tienda/](https://automatika.com.mx/tienda/)
- **Estado:** `publish`

---

### Carrito (ID: 695)

- **Slug:** `carrito`
- **URL Original:** [https://automatika.com.mx/carrito/](https://automatika.com.mx/carrito/)
- **Estado:** `publish`

#### Contenido del Editor Estándar (WordPress Content)

Puede que estés interesado en&hellip; ¡Tu carrito actualmente está vacío! Nuevo en la tienda

---

### Finalizar compra (ID: 696)

- **Slug:** `finalizar-compra`
- **URL Original:** [https://automatika.com.mx/finalizar-compra/](https://automatika.com.mx/finalizar-compra/)
- **Estado:** `publish`

---

### Mi cuenta (ID: 697)

- **Slug:** `mi-cuenta`
- **URL Original:** [https://automatika.com.mx/mi-cuenta/](https://automatika.com.mx/mi-cuenta/)
- **Estado:** `publish`

#### Contenido del Editor Estándar (WordPress Content)

[woocommerce_my_account]

---

### Términos y Condiciones (ID: 189)

- **Slug:** `terminos-y-condiciones`
- **URL Original:** [https://automatika.com.mx/terminos-y-condiciones/](https://automatika.com.mx/terminos-y-condiciones/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Terms And Conditions
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> These terms and conditions outline the rules and regulations for the use of [website_name].com. By accessing this website we assume you accept these terms and conditions in full. Do not continue to use [website_name].com if you do not accept all of the terms and conditions stated on this page. The following terminology applies to these Terms and Conditions, Privacy Statement and Disclaimer Notice and any or all Agreements: “Client”, “You” and “Your” refers to you, the person accessing this website and accepting the Company’s terms and conditions. “The Company”, “Ourselves”, “We”, “Our” and “Us”, refers to our Company. “Party”, “Parties”, or “Us”, refers to both the Client and ourselves, or either the Client or ourselves. All terms refer to the offer, acceptance and consideration of payment necessary to undertake the process of our assistance to the Client in the most appropriate manner, whether by formal meetings of a fixed duration, or any other means, for the express purpose of meeting the Client’s needs in respect of provision of the Company’s stated services/products, in accordance with and subject to, prevailing law of USA. Any use of the above terminology or other words in the singular, plural, capitalisation and/or he/she or they, are taken as interchangeable and therefore as referring to same. Cookies We employ the use of cookies. By using [website_name].com you consent to the use of cookies in accordance with [website_name]'s privacy policy. Most of the modern day interactive websites use cookies to enable us to retrieve user details for each visit. Cookies are used in some areas of our site to enable the functionality of this area and ease of use for those people visiting. Some of our affiliate / advertising partners may also use cookies. License Unless otherwise stated, [website_name] and/or it’s licensors own the intellectual property rights for all material on [website_name]. All intellectual property rights are reserved. You may view and/or print pages from http://[website_name].com for your own personal use subject to restrictions set in these terms and conditions. You must not: Republish material from http://[website_name].com Sell, rent or sub-license material from http://[website_name].com Reproduce, duplicate or copy material from http://[website_name].com Redistribute content from [website_name] (unless content is specifically made for redistribution). Hyperlinking to our Content The following organizations may link to our Web site without prior written approval: Government agencies; Search engines; News organizations; Online directory distributors when they list us in the directory may link to our Web site in the same manner as they hyperlink to the Web sites of other listed businesses; and Systemwide Accredited Businesses except soliciting non-profit organizations, charity shopping malls, and charity fundraising groups which may not hyperlink to our Web site. These organizations may link to our home page, to publications or to other Web site information so long as the link: (a) is not in any way misleading; (b) does not falsely imply sponsorship, endorsement or approval of the linking party and its products or services; and (c) fits within the context of the linking party’s site. We may consider and approve in our sole discretion other link requests from the following types of organizations: commonly-known consumer and/or business information sources such as Chambers of Commerce, American Automobile Association, AARP and Consumers Union; dot.com community sites; associations or other groups representing charities, including charity giving sites, online directory distributors; internet portals; accounting, law and consulting firms whose primary clients are businesses; and educational institutions and trade associations. We will approve link requests from these organizations if we determine that: (a) the link would not reflect unfavorably on us or our accredited businesses (for example, trade associations or other organizations representing inherently suspect types of business, such as work-at-home opportunities, shall not be allowed to link); (b)the organization does not have an unsatisfactory record with us; (c) the benefit to us from the visibility associated with the hyperlink outweighs the absence of ; and (d) where the link is in the context of general resource information or is otherwise consistent with editorial content in a newsletter or similar product furthering the mission of the organization. These organizations may link to our home page, to publications or to other Web site information so long as the link: (a) is not in any way misleading; (b) does not falsely imply sponsorship, endorsement or approval of the linking party and it products or services; and (c) fits within the context of the linking party’s site. If you are among the organizations listed in paragraph 2 above and are interested in linking to our website, you must notify us by contacting us. Please include your name, your organization name, contact information (such as a phone number and/or e-mail address) as well as the URL of your site, a list of any URLs from which you intend to link to our Web site, and a list of the URL(s) on our site to which you would like to link. Allow 2-3 weeks for a response. Approved organizations may hyperlink to our Web site as follows: By use of our corporate name; or By use of the uniform resource locator (Web address) being linked to; or By use of any other description of our Web site or material being linked to that makes sense within the context and format of content on the linking party’s site. No use of [website_name]'s logo or other artwork will be allowed for linking absent a trademark license agreement. Iframes Without prior approval and express written permission, you may not create frames around our Web pages or use other techniques that alter in any way the visual presentation or appearance of our Web site. Reservation of Rights We reserve the right at any time and in its sole discretion to request that you remove all links or any particular link to our Web site. You agree to immediately remove all links to our Web site upon such request. We also reserve the right to amend these terms and conditions and its linking policy at any time. By continuing to link to our Web site, you agree to be bound to and abide by these linking terms and conditions. Removal of links from our website If you find any link on our Web site or any linked web site objectionable for any reason, you may contact us about this. We will consider requests to remove links but will have no obligation to do so or to respond directly to you. Whilst we endeavour to ensure that the information on this website is correct, we do not warrant its completeness or accuracy; nor do we commit to ensuring that the website remains available or that the material on the website is kept up to date. Content Liability We shall have no responsibility or liability for any content appearing on your Web site. You agree to indemnify and defend us against all claims arising out of or based upon your Website. No link(s) may appear on any page on your Web site or within any context containing content or materials that may be interpreted as libelous, obscene or criminal, or which infringes, otherwise violates, or advocates the infringement or other violation of, any third party rights. Disclaimer To the maximum extent permitted by applicable law, we exclude all representations, warranties and conditions relating to our website and the use of this website (including, without limitation, any warranties implied by law in respect of satisfactory quality, fitness for purpose and/or the use of reasonable care and skill). Nothing in this disclaimer will: limit or exclude our or your liability for death or personal injury resulting from negligence; limit or exclude our or your liability for fraud or fraudulent misrepresentation; limit any of our or your liabilities in any way that is not permitted under applicable law; or exclude any of our or your liabilities that may not be excluded under applicable law. The limitations and exclusions of liability set out in this Section and elsewhere in this disclaimer: (a) are subject to the preceding paragraph; and (b) govern all liabilities arising under the disclaimer or in relation to the subject matter of this disclaimer, including liabilities arising in contract, in tort (including negligence) and for breach of statutory duty. To the extent that the website and the information and services on the website are provided free of charge, we will not be liable for any loss or damage of any nature. Credit &amp; Contact Information This Terms and conditions page was created at termsandconditionstemplate.com generator. If you have any queries regarding any of our terms, please contact us.

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-1-1.png`

---

### Politica de privacidad (ID: 186)

- **Slug:** `politica-privacidad`
- **URL Original:** [https://automatika.com.mx/politica-privacidad/](https://automatika.com.mx/politica-privacidad/)
- **Estado:** `publish`

#### Jerarquía de Encabezados (H1 - H4)

- **[H2]** Privacy Policy
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++
- **[H2]** UI Design +++
- **[H2]** Banding +++
- **[H2]** Marketing +++
- **[H2]** UX Research +++
- **[H2]** Mock Up +++
- **[H2]** Development +++
- **[H2]** Website +++

#### Bloques de Contenido y Textos Descriptivos

> **Bloque 1:**  
> [Website Name] (“us”, “we”, or “our”) operates the http://website_name.com website (the “Service”). This page informs you of our policies regarding the collection, use, and disclosure of personal data when you use our Service and the choices you have associated with that data. This Privacy Policy for [Website Name] is powered by FreePrivacyPolicy.com. We use your data to provide and improve the Service. By using the Service, you agree to the collection and use of information in accordance with this policy. Unless otherwise defined in this Privacy Policy, terms used in this Privacy Policy have the same meanings as in our Terms and Conditions, accessible from http://website_name.com We collect several different types of information for various purposes to provide and improve our Service to you. Personal Data While using our Service, we may ask you to provide us with certain personally identifiable information that can be used to contact or identify you (“Personal Data”). Personally identifiable information may include, but is not limited to: Email address Cookies and Usage Data Usage Data While using our Service, we may ask you to provide us with certain personally identifiable information that can be used to contact or identify you (“Personal Data”). Personally identifiable information may include, but is not limited to: Email address Cookies and Usage Data Information Collection And Use We use cookies and similar tracking technologies to track the activity on our Service and hold certain information. Cookies are files with a small amount of data which may include an anonymous unique identifier. Cookies are sent to your browser from a website and stored on your device. Tracking technologies also used are beacons, tags, and scripts to collect and track information and to improve and analyze our Service. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent. However, if you do not accept cookies, you may not be able to use some portions of our Service. Examples of Cookies we use: Session Cookies. We use Session Cookies to operate our Service. Preference Cookies. We use Preference Cookies to remember your preferences and various settings. Security Cookies. We use Security Cookies for security purposes. Use of Data [Website Name] uses the collected data for various purposes: To provide and maintain the Service To notify you about changes to our Service To allow you to participate in interactive features of our Service when you choose to do so To provide customer care and support To provide analysis or valuable information so that we can improve the Service To monitor the usage of the Service To detect, prevent and address technical issues Transfer Of Data Your information, including Personal Data, may be transferred to — and maintained on — computers located outside of your state, province, country or other governmental jurisdiction where the data protection laws may differ from those from your jurisdiction. If you are located outside Bangladesh and choose to provide information to us, please note that we transfer the data, including Personal Data, to Bangladesh and process it there. Your consent to this Privacy Policy followed by your submission of such information represents your agreement to that transfer. [Website Name] will take all steps reasonably necessary to ensure that your data is treated securely and in accordance with this Privacy Policy and no transfer of your Personal Data will take place to an organization or a country unless there are adequate controls in place including the security of your data and other personal information. Legal Requirements [Website Name] may disclose your Personal Data in the good faith belief that such action is necessary to: To comply with a legal obligation To protect and defend the rights or property of [Website Name] To prevent or investigate possible wrongdoing in connection with the Service To protect the personal safety of users of the Service or the public To protect against legal liability Security Of Data The security of your data is important to us, but remember that no method of transmission over the Internet, or method of electronic storage is 100% secure. While we strive to use commercially acceptable means to protect your Personal Data, we cannot guarantee its absolute security. Service Providers We may employ third party companies and individuals to facilitate our Service (“Service Providers”), to provide the Service on our behalf, to perform Service-related services or to assist us in analyzing how our Service is used. These third parties have access to your Personal Data only to perform these tasks on our behalf and are obligated not to disclose or use it for any other purpose. We may use third-party Service Providers to monitor and analyze the use of our Service. Google Analytics Google Analytics is a web analytics service offered by Google that tracks and reports website traffic. Google uses the data collected to track and monitor the use of our Service. This data is shared with other Google services. Google may use the collected data to contextualize and personalize the ads of its own advertising network. You can opt-out of having made your activity on the Service available to Google Analytics by installing the Google Analytics opt-out browser add-on. The add-on prevents the Google Analytics JavaScript (ga.js, analytics.js, and dc.js) from sharing information with Google Analytics about visits activity. For more information on the privacy practices of Google, please visit the Google Privacy &amp; Terms web page: https://policies.google.com/privacy?hl=en Links To Other Sites Our Service may contain links to other sites that are not operated by us. If you click on a third party link, you will be directed to that third party’s site. We strongly advise you to review the Privacy Policy of every site you visit. We have no control over and assume no responsibility for the content, privacy policies or practices of any third party sites or services. Children’s Privacy Our Service does not address anyone under the age of 18 (“Children”). We do not knowingly collect personally identifiable information from anyone under the age of 18. If you are a parent or guardian and you are aware that your Children have provided us with Personal Data, please contact us. If we become aware that we have collected Personal Data from children without verification of parental consent, we take steps to remove that information from our servers. Changes To This Privacy Policy We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page. We will let you know via email and/or a prominent notice on our Service, prior to the change becoming effective and update the “effective date” at the top of this Privacy Policy. You are advised to review this Privacy Policy periodically for any changes. Changes to this Privacy Policy are effective when they are posted on this page. Contact Us If you have any questions about this Privacy Policy, please contact us at hello@website_name.com

#### Recursos Visuales y Media Clave

- `https://automatika.com.mx/wp-content/uploads/2025/08/comet_ohoas0-1-1-1.png`

---

### Política de devoluciones y reembolsos (ID: 698)

- **Slug:** `refund_returns`
- **URL Original:** [https://automatika.com.mx/?page_id=698](https://automatika.com.mx/?page_id=698)
- **Estado:** `draft`

#### Contenido del Editor Estándar (WordPress Content)

This is a sample page. Overview Our refund and returns policy lasts 30 days. If 30 days have passed since your purchase, we can’t offer you a full refund or exchange. To be eligible for a return, your item must be unused and in the same condition that you received it. It must also be in the original packaging. Several types of goods are exempt from being returned. Perishable goods such as food, flowers, newspapers or magazines cannot be returned. We also do not accept products that are intimate or sanitary goods, hazardous materials, or flammable liquids or gases. Additional non-returnable items: Gift cards Downloadable software products Some health and personal care items To complete your return, we require a receipt or proof of purchase. Please do not send your purchase back to the manufacturer. There are certain situations where only partial refunds are granted: Book with obvious signs of use CD, DVD, VHS tape, software, video game, cassette tape, or vinyl record that has been opened. Any item not in its original condition, is damaged or missing parts for reasons not due to our error. Any item that is returned more than 30 days after delivery Refunds Once your return is received and inspected, we will send you an email to notify you that we have received your returned item. We will also notify you of the approval or rejection of your refund. If you are approved, then your refund will be processed, and a credit will automatically be applied to your credit card or original method of payment, within a certain amount of days. Late or missing refunds If you haven’t received a refund yet, first check your bank account again. Then contact your credit card company, it may take some time before your refund is officially posted. Next contact your bank. There is often some processing time before a refund is posted. If you’ve done all of this and you still have not received your refund yet, please contact us at {email address}. Sale items Only regular priced items may be refunded. Sale items cannot be refunded. Exchanges We only replace items if they are defective or damaged. If you need to exchange it for the same item, send us an email at {email address} and send your item to: {physical address}. Gifts If the item was marked as a gift when purchased and shipped directly to you, you’ll receive a gift credit for the value of your return. Once the returned item is received, a gift certificate will be mailed to you. If the item wasn’t marked as a gift when purchased, or the gift giver had the order shipped to themselves to give to you later, we will send a refund to the gift giver and they will find out about your return. Shipping returns To return your product, you should mail your product to: {physical address}. You will be responsible for paying for your own shipping costs for returning your item. Shipping costs are non-refundable. If you receive a refund, the cost of return shipping will be deducted from your refund. Depending on where you live, the time it may take for your exchanged product to reach you may vary. If you are returning more expensive items, you may consider using a trackable shipping service or purchasing shipping insurance. We don’t guarantee that we will receive your returned item. Need help? Contact us at {email} for questions related to refunds and returns.

---

## 4. Banco Oficial de Preguntas Frecuentes (FAQs)

*Estas 25 preguntas y respuestas corresponden al repositorio oficial de Automatika (utilizado como Base de Conocimiento para el Agente de IA y la sincronización con Google Sheets).*

### 4.1. Sobre Automatika y Propuesta de Valor

#### 1. ¿Qué es Automatika?

Automatika es una agencia digital especializada en diseño web, marketing digital y automatización empresarial con inteligencia artificial. Ayudamos a empresas y emprendedores a atraer clientes, optimizar procesos y vender en línea de forma automatizada.

#### 2. ¿Qué servicios ofrece Automatika?

Ofrecemos diseño web automatizado, e‑commerce inteligente, marketing digital automatizado, generación de contenido con IA, automatizaciones empresariales y soluciones digitales para mejorar la eficiencia de los negocios.

#### 3. ¿Qué es una página web automatizada?

Es un sitio web que además de mostrar información automatiza procesos como captación de clientes, respuestas automáticas, formularios inteligentes y seguimiento de prospectos.

#### 4. ¿Automatika puede crear una tienda en línea?

Sí, desarrollamos tiendas en línea inteligentes que permiten gestionar productos, pagos, inventario y pedidos de forma automatizada.

#### 5. ¿Mi negocio necesita una página web?

Una página web ayuda a generar confianza, atraer clientes y vender en línea. Incluso los negocios locales pueden beneficiarse de una presencia digital profesional.

### 4.2. Servicios, Metodología e Inteligencia Artificial

#### 6. ¿Qué diferencia a Automatika de otras agencias?

Nos enfocamos en automatización e inteligencia artificial para que los negocios puedan atraer clientes, optimizar procesos y funcionar de forma eficiente.

#### 7. ¿Trabajan con WordPress?

Sí, utilizamos WordPress para crear sitios web rápidos, seguros, escalables y optimizados para posicionamiento y conversión.

#### 8. ¿Cuánto cuesta una página web?

El costo depende del tipo de proyecto, funcionalidades y automatizaciones requeridas. Cada proyecto se evalúa según las necesidades del negocio.

#### 9. ¿Cuánto tiempo tarda desarrollar un sitio web?

El tiempo de desarrollo depende de la complejidad del proyecto, pero puede variar desde algunos días hasta varias semanas.

#### 10. ¿Automatika también hace marketing digital?

Sí, desarrollamos estrategias de marketing digital automatizado para atraer clientes, segmentar audiencias y generar conversiones.

#### 11. ¿Qué tipo de negocios pueden trabajar con Automatika?

Trabajamos con emprendedores, empresas, comercios locales, e‑commerce y profesionales que buscan mejorar su presencia digital.

#### 12. ¿Ofrecen posicionamiento SEO?

Sí, optimizamos sitios web para mejorar su visibilidad en buscadores y atraer tráfico orgánico de clientes potenciales.

### 4.3. Precios, Planes y Proceso de Contratación

#### 13. ¿Qué son las automatizaciones empresariales?

Son flujos de trabajo digitales que conectan herramientas y sistemas para reducir tareas manuales y mejorar la eficiencia del negocio.

#### 14. ¿Automatika utiliza inteligencia artificial?

Sí, utilizamos inteligencia artificial para generación de contenido, automatización de procesos, chatbots y optimización del marketing digital.

#### 15. ¿Pueden integrar chatbots en mi sitio web?

Sí, implementamos chatbots que responden preguntas frecuentes, capturan leads y mejoran la atención al cliente.

#### 16. ¿Automatika ofrece soporte después de crear el sitio web?

Sí, ofrecemos mantenimiento, soporte y mejoras continuas para asegurar el correcto funcionamiento del sitio.

#### 17. ¿Pueden rediseñar una página web existente?

Sí, podemos rediseñar sitios web existentes para mejorar su diseño, velocidad, experiencia de usuario y conversión.

#### 18. ¿Mi sitio web será compatible con celulares?

Sí, todos nuestros sitios web son responsivos y funcionan correctamente en celulares, tablets y computadoras.

### 4.4. Tiempos de Entrega, Mantenimiento y Soporte

#### 19. ¿Pueden ayudar a automatizar procesos de mi empresa?

Sí, diseñamos soluciones que conectan herramientas digitales para automatizar tareas repetitivas y mejorar la productividad.

#### 20. ¿Ofrecen generación de contenido con inteligencia artificial?

Sí, creamos contenido optimizado para web, blogs y marketing digital utilizando herramientas de inteligencia artificial.

#### 21. ¿Necesito conocimientos técnicos para trabajar con Automatika?

No, nuestro equipo se encarga de toda la parte técnica para que puedas enfocarte en tu negocio.

#### 22. ¿Automatika también ayuda a captar clientes?

Sí, nuestras soluciones están diseñadas para atraer visitantes y convertirlos en prospectos mediante estrategias digitales.

#### 23. ¿Pueden migrar mi sitio web a otro hosting?

Sí, realizamos migraciones seguras de sitios web para mejorar rendimiento, estabilidad y seguridad.

#### 24. ¿Cómo puedo empezar un proyecto con Automatika?

Solo necesitas compartir información sobre tu proyecto y objetivos para que podamos analizar tu caso y proponerte una solución.

#### 25. ¿Automatika trabaja con empresas de cualquier tamaño?

Sí, desarrollamos soluciones tanto para emprendedores como para empresas que buscan crecer digitalmente.

## 5. Glosario y Propuesta de Automatización con n8n

Para convertir a **automatika.com.mx** en una máquina de generación y nutrición de prospectos 24/7, se especifica la arquitectura de integración con **n8n**.

### 5.1. Puntos de Entrada y Disparadores (Triggers)

| Punto de Captura | Ubicación en Web | Método de Integración | Endpoint / Webhook n8n |
| :--- | :--- | :--- | :--- |
| **Formulario de Contacto** | `/contacto/` (ID 198) | POST JSON Webhook desde MetForm / Elementor Form | `https://n8n.[dominio]/webhook/lead-contacto` |
| **Reserva de Llamada** | `/agenda-tu-llamada/` (ID 609) | Calendly / Cal.com Webhook (`invitee.created`) | `https://n8n.[dominio]/webhook/calendly-booking` |
| **Widget de Chatbot IA Flotante** | Global (Esquina inferior) | Webhook directo LangChain / n8n Chat Trigger | `https://n8n.[dominio]/webhook/e8654818-bf27-4b75-ad93-9cc3ea22f3fb` |
| **Botones Rápidos de WhatsApp** | Header, Footer, Hero y Precios | Enlace con texto predeterminado hacia API de WhatsApp | `https://wa.me/527224192062?text=...` con webhook de WhatsApp Cloud API / Evolution API |

---

### 5.2. Esquema de Datos del Lead (JSON Payload Unificado)

Cualquiera de los puntos de captura enviará la información normalizada hacia n8n con la siguiente estructura:

```json
{
  "timestamp": "2026-10-22T15:00:00Z",
  "origen": "formulario_contacto_web",
  "lead": {
    "nombre": "Carlos",
    "apellido": "Rodríguez",
    "nombre_completo": "Carlos Rodríguez",
    "email": "carlos@empresa.com",
    "whatsapp": "+527221234567",
    "empresa": "Transportes CR",
    "servicio_interes": "Diseño Web Automatizado",
    "presupuesto_estimado": "Standard ($2,200 USD)",
    "mensaje": "Requiero automatizar la cotización de fletes y renovar el portal web."
  },
  "utm_params": {
    "utm_source": "google",
    "utm_medium": "cpc",
    "utm_campaign": "rediseño_2026"
  }
}
```

---

### 5.3. Flujo Automatizado en n8n (Diagrama de Proceso)

```mermaid
flowchart TD
    A["Entrada del Prospecto (Formulario / Calendly / Chatbot)"] --> B["Webhook Trigger en n8n"]
    B --> C["Nodo: Validación y Limpieza de Teléfono/Email"]
    C --> D["Nodo: Clasificación y Calificación IA (OpenAI GPT-4o / 4.1)"]
    D --> E["Nodo: Registro en CRM / Google Sheets"]
    E --> F{"¿Es Lead Calificado?"}
    F -- Sí --> G["Enviar Alerta Inmediata a WhatsApp del Equipo (+52 722 419 2062)"]
    F -- Sí --> H["Crear Deal / Tarea en CRM"]
    F -- Sí --> I["Disparar Email de Bienvenida con Dossier de Servicios"]
    F -- No --> J["Registrar en Lista de Nurturing por Email"]
```

---

### 5.4. Integración del Chatbot Existente (Workflow n8n)

De acuerdo con el flujo actual en `C:\Users\Luiz Enrike\Documents\Automatika jsons\chatbot.json`:
- **Webhook ID:** `e8654818-bf27-4b75-ad93-9cc3ea22f3fb`
- **Modelo:** OpenAI `gpt-4.1` (temperatura 0.3 para máxima precisión).
- **Herramienta Conectada:** `consultar_faqs`
  - Google Sheets ID: `1n55HwR9Q23n3FS52mEkaKQWlMgI1FWQXQrVhkzR0wDI`
  - URL: `https://docs.google.com/spreadsheets/d/1n55HwR9Q23n3FS52mEkaKQWlMgI1FWQXQrVhkzR0wDI/edit?usp=drivesdk`
- **Rol del Agente:** Asesor digital comercial que califica la necesidad del cliente y lo conduce al formulario `https://automatika.com.mx/contacto/` para agendar y cotizar formalmente.

---

### 5.5. Glosario de Términos de Automatización

- **Webhook:** Endpoint HTTP que permite a WordPress o Calendly notificar en tiempo real a n8n cuando un evento ocurre (envío de formulario o agendamiento).
- **n8n:** Plataforma de orquestación y automatización de flujos de trabajo (*workflow automation*) autoalojada o cloud.
- **RAG (Retrieval-Augmented Generation):** Técnica mediante la cual el asistente IA consulta las 25 FAQs oficiales antes de generar una respuesta al cliente potencial.
- **Lead Qualification:** Proceso automático donde el modelo analiza el mensaje del prospecto y clasifica su urgencia, tamaño de proyecto y viabilidad.
- **Dossier de Servicios:** PDF interactivo enviado automáticamente por correo electrónico y WhatsApp tras la recepción del lead.

---
*Fin del Respaldo de Contenido y Arquitectura — Automatika.com.mx*
