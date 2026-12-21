/* Formulari za usluge za firme (nekretnine, obrada proizvoda).
   Prikazuje potvrdu posle slanja. Slike se šalju linkom ili preko WhatsApp-a. */
(function () {
  'use strict';
  var forms = document.querySelectorAll('.firme-form');
  if (!forms.length) return;

  var sent = /[?&]sent=true/.test(window.location.search);

  forms.forEach(function (form) {
    var status = form.querySelector('.firme-form__status');

    if (sent && status) {
      status.hidden = false;
      form.querySelectorAll('input,select,textarea,button').forEach(function (el) { el.disabled = true; });
    }

  });

  var submitEvent = function (form) {
    form.addEventListener('submit', function () {
      if (typeof gtag === 'function') gtag('event', 'form_submit', { form_id: form.id });
    });
  };
  forms.forEach(submitEvent);
})();
