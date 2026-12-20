/* =========================================================
   LP: Konsultacja CV + LinkedIn (projekt demo) – zachowanie strony
   Etap 3: walidacja formularza i demonstracyjny sukces.
   Etap 4: sygnały do lokalnej warstwy danych (dataLayer) – wejście dla GTM.

   Zasady:
   - formularz NIE wysyła żadnego żądania do serwera (preventDefault, brak fetch/XHR),
   - wartości pól NIE trafiają do URL ani do dataLayer (tylko nazwy zdarzeń i stałe parametry),
   - najwyżej jeden sukces (i jeden lead_success) na wyświetlenie strony.
   - Strona NIE wysyła niczego do GA4 ani Meta – robi to GTM na podstawie sygnałów.
   ========================================================= */

// Nie nadpisujemy tablicy – GTM/Cookiebot mogą już mieć w niej wpisy.
window.dataLayer = window.dataLayer || [];

(function () {
  'use strict';

  var FORM_ID = 'lead-form';   // wartość parametru form_id (stała, nie pochodzi z pól)
  var SUCCESS_TEXT = 'Demonstracja zakończona — dane nie zostały wysłane';

  /* ---------- ETAP 4: cta_click ---------- */
  // Każde rzeczywiste kliknięcie (także Enter na linku z klawiatury) = jeden sygnał.
  // Mierzone są tylko elementy z data-cta-location (cta-hero, cta-oferta);
  // link „Przejdź do formularza” celowo go nie ma.
  var ctas = document.querySelectorAll('[data-cta-location]');
  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener('click', function () {
      window.dataLayer.push({
        event: 'cta_click',
        cta_location: cta.getAttribute('data-cta-location')   // 'hero' albo 'oferta'
      });
    });
  });

  var form = document.getElementById(FORM_ID);
  if (!form) { return; }

  var submitBtn = document.getElementById('lead-submit');
  var statusEl  = document.getElementById('form-status');

  // Stan tego wyświetlenia strony (resetuje się dopiero po przeładowaniu)
  var formStarted   = false;
  var leadSucceeded = false;

  /* ---------- ETAP 4: form_start ---------- */
  // Pierwsza zmiana wartości dowolnego pola w tym wyświetleniu strony.
  // Samo kliknięcie w pole lub przejście Tabem NIE jest zmianą wartości.
  // 'input' – wpisywanie; 'change' – zapas dla list i checkboxów w starszych przeglądarkach.
  function onFirstChange() {
    if (formStarted) { return; }
    formStarted = true;
    window.dataLayer.push({
      event: 'form_start',
      form_id: FORM_ID
    });
  }
  form.addEventListener('input', onFirstChange);
  form.addEventListener('change', onFirstChange);

  /* ---------- ETAP 3: reguły walidacji (teksty zgodnie z briefem §6) ---------- */
  // Każda reguła zwraca '' (poprawne) albo treść błędu.
  var rules = {
    'email': function (el) {
      var v = el.value.trim();
      if (v === '') { return 'Podaj adres e-mail, np. test@example.com'; }
      // jeden znak @, tekst przed nim, domena z kropką (np. test@example.com)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(v)) {
        return 'Ten adres wygląda na niepełny – sprawdź znak @ i domenę.';
      }
      return '';
    },
    'it-area': function (el) {
      return el.value === '' ? 'Wybierz obszar, w którym szukasz pracy.' : '';
    },
    'contact-consent': function (el) {
      return el.checked ? '' : 'Zaznacz zgodę, abyśmy mogli odpowiedzieć na zgłoszenie.';
    }
  };

  var fieldIds = ['email', 'it-area', 'contact-consent'];   // kolejność = kolejność fokusu po błędzie

  function setError(el, message) {
    var errorEl = document.getElementById(el.id + '-error');
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      el.setAttribute('aria-invalid', 'true');   // czytnik ekranu: pole błędne; CSS: czerwona ramka
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
      el.removeAttribute('aria-invalid');
    }
  }

  function validateField(el) {
    var message = rules[el.id](el);
    setError(el, message);
    return message === '';
  }

  // Walidacja w trakcie wypełniania
  fieldIds.forEach(function (id) {
    var el = document.getElementById(id);
    var touched = false;   // bez błędu, gdy ktoś tylko przechodzi Tabem przez puste pole

    el.addEventListener('change', function () {
      touched = true;
      validateField(el);
    });

    el.addEventListener('blur', function () {
      if (touched || el.value.trim() !== '') { touched = true; validateField(el); }
    });

    // Gdy pole ma już błąd, poprawka usuwa komunikat na bieżąco
    el.addEventListener('input', function () {
      if (el.getAttribute('aria-invalid') === 'true') { validateField(el); }
    });
  });

  /* ---------- Wysyłka ---------- */
  form.addEventListener('submit', function (event) {
    event.preventDefault();          // brak przeładowania, brak żądania, nic nie trafia do URL

    if (leadSucceeded) { return; }   // kolejna próba po sukcesie – ignorowana

    // 1) WALIDACJA – wszystkie pola, żeby pokazać wszystkie błędy naraz
    var firstInvalid = null;
    fieldIds.forEach(function (id) {
      var el = document.getElementById(id);
      if (!validateField(el) && !firstInvalid) { firstInvalid = el; }
    });

    if (firstInvalid) {
      firstInvalid.focus();          // błąd: fokus na pierwszym błędnym polu
      return;                        // KONIEC – brak sukcesu i brak lead_success
    }

    // 2) POTWIERDZONY (symulowany) SUKCES – tylko tu docieramy po poprawnej walidacji
    leadSucceeded = true;
    submitBtn.disabled = true;       // drugi sukces w tym wyświetleniu strony jest niemożliwy
    statusEl.textContent = SUCCESS_TEXT;

    // ETAP 4: lead_success – jedyne miejsce w kodzie; bez wartości pól.
    // GTM zamieni go na GA4 generate_lead i Meta Lead (spotkanie 3–4).
    window.dataLayer.push({
      event: 'lead_success',
      form_id: FORM_ID
    });
  });

  /* ---------- Ustawienia prywatności ---------- */
  var privacyBtn = document.getElementById('privacy-settings');
  if (privacyBtn) {
    privacyBtn.addEventListener('click', function () {
      // Cookiebot zostanie dodany przez GTM (spotkanie 3). Do tego czasu przycisk nic nie robi.
      if (window.Cookiebot && typeof window.Cookiebot.renew === 'function') {
        window.Cookiebot.renew();
      } else {
        console.info('Cookiebot nie jest jeszcze załadowany.');
      }
    });
  }
})();