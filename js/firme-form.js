/* Formulari za usluge za firme (nekretnine, obrada proizvoda).
   Proverava broj i veličinu slika i prikazuje potvrdu posle slanja. */
(function () {
  'use strict';
  var forms = document.querySelectorAll('.firme-form');
  if (!forms.length) return;

  var sent = /[?&]sent=true/.test(window.location.search);

  forms.forEach(function (form) {
    var input = form.querySelector('input[type="file"]');
    var note = form.querySelector('[data-files-note]');
    var status = form.querySelector('.firme-form__status');
    var original = note ? note.textContent : '';

    if (sent && status) {
      status.hidden = false;
      form.querySelectorAll('input,select,textarea,button').forEach(function (el) { el.disabled = true; });
    }

    if (!input) return;
    input.addEventListener('change', function () {
      var maxFiles = parseInt(input.dataset.maxFiles || '20', 10);
      var maxBytes = parseInt(input.dataset.maxMb || '10', 10) * 1024 * 1024;
      var files = Array.prototype.slice.call(input.files);
      var problem = '';
      if (files.length > maxFiles) problem = 'Izabrano je previše slika (najviše ' + maxFiles + '). Ostale pošaljite preko WhatsApp-a.';
      files.forEach(function (f) {
        if (!problem && f.size > maxBytes) problem = 'Slika "' + f.name + '" je veća od ' + input.dataset.maxMb + ' MB.';
      });
      if (problem) {
        input.value = '';
        if (note) note.textContent = problem;
      } else if (note) {
        note.textContent = files.length ? 'Izabrano slika: ' + files.length : original;
      }
    });
  });

  var submitEvent = function (form) {
    form.addEventListener('submit', function () {
      if (typeof gtag === 'function') gtag('event', 'form_submit', { form_id: form.id });
    });
  };
  forms.forEach(submitEvent);
})();
