// ========================================
// MENÚ DE NAVEGACIÓN
// ========================================

const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');

if (toggle && nav) {
    toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? '×' : '☰';
    });
}


// ========================================
// FORMULARIO DE CONTACTO: VALIDACIONES PERSONALIZADAS + ANTI-SPAM
// ========================================

const form = document.querySelector('#contact-form');

if (form) {
    const nameInput = form.querySelector('#name');
    const phoneInput = form.querySelector('#phone');
    const emailInput = form.querySelector('#email');
    const topicInput = form.querySelector('#topic');
    const messageInput = form.querySelector('#message');
    const honeypot = form.querySelector('#website');
    const messageCount = form.querySelector('#message-count');
    const formStartedAt = Date.now();

    const MAX_MESSAGE = 600;

    const fields = {
        name:    { input: nameInput,    error: form.querySelector('#name-error') },
        phone:   { input: phoneInput,   error: form.querySelector('#phone-error') },
        email:   { input: emailInput,   error: form.querySelector('#email-error') },
        topic:   { input: topicInput,   error: form.querySelector('#topic-error') },
        message: { input: messageInput, error: form.querySelector('#message-error') }
    };

    // Orden en que se validan los campos al enviar.
    const fieldOrder = ['name', 'phone', 'email', 'topic', 'message'];

    // Cuenta caracteres Unicode correctamente (incluye tildes y emojis).
    const lengthOf = value => Array.from(value).length;

    function showError(fieldName, message) {
        const field = fields[fieldName];
        field.error.textContent = message;
        field.input.classList.toggle('input-invalid', Boolean(message));
        field.input.setAttribute('aria-invalid', String(Boolean(message)));
    }

    // --- Validadores individuales: devuelven true si el campo es válido ---
    function validateName() {
        const value = nameInput.value.trim();
        if (!value) { showError('name', 'El nombre es obligatorio.'); return false; }
        if (lengthOf(value) > 50) { showError('name', 'El nombre no puede superar los 50 caracteres.'); return false; }
        showError('name', '');
        return true;
    }

    function validatePhone() {
        const value = phoneInput.value.trim();
        if (!value) { showError('phone', 'El teléfono es obligatorio.'); return false; }
        if (value.length > 12) { showError('phone', 'El teléfono no puede superar los 12 caracteres.'); return false; }
        if (!/^\+?\d+$/.test(value)) {
            showError('phone', 'Usa solamente números y un + opcional al inicio.');
            return false;
        }
        showError('phone', '');
        return true;
    }

    function validateEmail() {
        const value = emailInput.value.trim();
        // El correo ahora SÍ es obligatorio.
        if (!value) { showError('email', 'El correo electrónico es obligatorio.'); return false; }
        if (lengthOf(value) > 50) { showError('email', 'El correo no puede superar los 50 caracteres.'); return false; }
        const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
        if (!emailPattern.test(value)) { showError('email', 'Ingresa un correo electrónico válido.'); return false; }
        showError('email', '');
        return true;
    }

    function validateTopic() {
        if (!topicInput.value.trim()) { showError('topic', 'Debes seleccionar un tipo de consulta.'); return false; }
        showError('topic', '');
        return true;
    }

    function validateMessage() {
        const value = messageInput.value.trim();
        if (!value) { showError('message', 'El mensaje es obligatorio.'); return false; }
        if (lengthOf(value) > MAX_MESSAGE) { showError('message', `El mensaje no puede superar los ${MAX_MESSAGE} caracteres.`); return false; }
        showError('message', '');
        return true;
    }

    const validators = {
        name: validateName,
        phone: validatePhone,
        email: validateEmail,
        topic: validateTopic,
        message: validateMessage
    };

    // --- Validación SECUENCIAL: se detiene en el primer campo inválido ---
    // Devuelve true si todo es válido; false si encontró un error (y ya lo mostró).
    function validateSequentially() {
        for (const fieldName of fieldOrder) {
            if (!validators[fieldName]()) {
                fields[fieldName].input.focus();
                return false;
            }
        }
        return true;
    }

    // --- Validación en tiempo real: solo el campo que el usuario toca ---
    // Solo muestra error si el campo YA tenía un error visible (para no molestar
    // mientras escribe por primera vez).
    function revalidateOnInput(fieldName) {
        const field = fields[fieldName];
        if (!field.input.classList.contains('input-invalid')) return;
        validators[fieldName]();
    }

    nameInput.addEventListener('input', () => revalidateOnInput('name'));
    phoneInput.addEventListener('input', () => revalidateOnInput('phone'));
    emailInput.addEventListener('input', () => revalidateOnInput('email'));
    topicInput.addEventListener('change', () => {
        // En un select sí conviene validar al cambiar, porque es una acción deliberada.
        validateTopic();
    });

    messageInput.addEventListener('input', () => {
        // Cortar la escritura al llegar al límite de 600 caracteres.
        if (lengthOf(messageInput.value) > MAX_MESSAGE) {
            const chars = Array.from(messageInput.value).slice(0, MAX_MESSAGE);
            messageInput.value = chars.join('');
        }
        messageCount.textContent = `${lengthOf(messageInput.value)} / ${MAX_MESSAGE} caracteres`;
        revalidateOnInput('message');
    });

    // Inicializar contador
    messageCount.textContent = `0 / ${MAX_MESSAGE} caracteres`;

    // --- Anti-spam: límite de reenvío tras un envío exitoso ---
    let lastSuccessfulSend = 0;
    const RESEND_COOLDOWN_MS = 5000; // 5 s entre envíos exitosos

    form.addEventListener('submit', (event) => {
        event.preventDefault();

        // Honeypot: un bot que complete este campo no puede enviar la consulta.
        if (honeypot && honeypot.value.trim() !== '') {
            return;
        }

        // Cooldown solo DESPUÉS de un envío exitoso (no bloquea el primer intento
        // ni los reintentos tras corregir errores).
        if (lastSuccessfulSend && Date.now() - lastSuccessfulSend < RESEND_COOLDOWN_MS) {
            alert('Tu consulta ya fue enviada. Espera unos segundos antes de enviar otra.');
            return;
        }

        // Validación secuencial: se detiene en el primer error y enfoca ese campo.
        if (!validateSequentially()) {
            return;
        }

        // ========================================
        // NÚMERO DE WHATSAPP DE SIMBIÓTICA LEGAL
        // ========================================
        const numeroWhatsApp = "56979646332";

        const nombre = nameInput.value.trim();
        const telefono = phoneInput.value.trim();
        const correo = emailInput.value.trim();
        const consulta = topicInput.value.trim();
        const mensaje = messageInput.value.trim();

        const texto = `Hola, Simbiótica Legal. Quisiera realizar una consulta.

DATOS DEL CLIENTE

Nombre: ${nombre}

Teléfono: ${telefono}

Correo electrónico: ${correo}

TIPO DE CONSULTA

${consulta}

DETALLE DE LA CONSULTA

${mensaje}`;

        const url = `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(texto)}`;
        window.open(url, '_blank', 'noopener,noreferrer');

        // Registrar envío exitoso para el cooldown.
        lastSuccessfulSend = Date.now();
    });
}

// ========================================
// BARRA SUPERIOR: OCULTAR AL BAJAR Y MOSTRAR AL SUBIR
// ========================================
(() => {
  const topbar = document.querySelector('.contact-topbar');
  if (!topbar) return;

  let lastScrollY = window.scrollY;
  let ticking = false;
  const threshold = 8;
  const hideAfter = 70;

  const updateTopbar = () => {
    const currentY = window.scrollY;
    const delta = currentY - lastScrollY;

    if (currentY <= hideAfter) {
      document.body.classList.remove('contact-bar-hidden');
    } else if (delta > threshold) {
      document.body.classList.add('contact-bar-hidden');
    } else if (delta < -threshold) {
      document.body.classList.remove('contact-bar-hidden');
    }

    lastScrollY = currentY;
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateTopbar);
      ticking = true;
    }
  }, { passive: true });
})();


// ========================================
// APARICIÓN DE TARJETAS Y SECCIONES AL DESPLAZARSE
// 🔧 IGNORA prefers-reduced-motion: la animación se ejecuta siempre.
// ========================================
(() => {
  const supportsIO = 'IntersectionObserver' in window;

  const selectors = [
    '.section-heading',
    '.cards .card',
    '.split > *',
    '.content-grid > *',
    '.lawyer-profile',
    '.faq details',
    '.form-shell',
    '.prose > *',
    '.side-box'
  ];

  const elements = [...document.querySelectorAll(selectors.join(','))];

  console.log('[reveal] elementos encontrados =', elements.length);

  if (elements.length === 0) {
    console.warn('[reveal] No se encontró ningún elemento. Revisa las clases del HTML.');
    return;
  }

  // 🔧 Si no hay IntersectionObserver, mostramos todo sin animación.
  //    Pero NO comprobamos prefers-reduced-motion.
  if (!supportsIO) {
    elements.forEach(el => el.classList.add('reveal-visible'));
    return;
  }

  elements.forEach((element) => {
    if (element.classList.contains('reveal-ready')) return;
    element.classList.add('reveal-ready');

    const siblings = element.parentElement ? [...element.parentElement.children] : [];
    const position = siblings.indexOf(element);
    const fromLeft = position % 2 === 0;
    element.classList.add(fromLeft ? 'reveal-from-left' : 'reveal-from-right');
    element.style.setProperty('--reveal-delay', `${Math.min(position % 3, 2) * 90}ms`);
  });

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('reveal-visible');
        obs.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.01,
    rootMargin: '0px 0px -20px 0px'
  });

  elements.forEach(el => observer.observe(el));
})();

// ========================================
// ANIMACIÓN DE ENTRADA DE PÁGINA
// ========================================
(() => {
  requestAnimationFrame(() => {
    document.body.classList.add('page-loaded');
  });
})();

// ========================================
// PRELOADER CON VIDEO
// 🔧 Espera a que el video termine (~5s) antes de ocultarse.
//    Incluye respaldos si el video falla o el autoplay es bloqueado.
// ========================================
(() => {
  const preloader = document.getElementById('preloader');
  if (!preloader) return;

  document.body.classList.add('preloading');

  const video = preloader.querySelector('video');
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;

    preloader.classList.add('is-done');
    document.body.classList.remove('preloading');

    preloader.addEventListener('transitionend', () => {
      preloader.remove();
    }, { once: true });

    // Fallback por si transitionend no dispara
    setTimeout(() => preloader.remove(), 900);
  };

  if (video) {
    // Cuando el video termina, ocultamos el preloader
    video.addEventListener('ended', finish);

    // Si el video falla, ocultamos tras un breve margen
    video.addEventListener('error', () => setTimeout(finish, 500));

    // Intentar reproducir (algunos navegadores requieren play() explícito)
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Si el autoplay está bloqueado, no dejes al usuario atrapado
        setTimeout(finish, 1200);
      });
    }

    // Respaldo máximo: si por lo que sea el video no termina,
    // ocultamos el preloader a los 8 segundos.
    setTimeout(finish, 8000);
  } else {
    // Si no hay video (por ejemplo, mientras pruebas), ocultar tras un momento
    setTimeout(finish, 800);
  }
})();