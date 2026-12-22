/* Formulari za usluge za firme (nekretnine, obrada proizvoda).
   Slike se prvo otpremaju na naš prijem (workers/upload), a upit sa linkovima
   ka slikama zatim ide preko Web3Forms na email. */
(function () {
  'use strict';
  // Upisati adresu posle objavljivanja Worker-a, npr. https://angelicphoto-upload.NALOG.workers.dev/upload
  var UPLOAD_URL = '';
  var forms = document.querySelectorAll('.firme-form');
  if (!forms.length) return;

  var sent = /[?&]sent=true/.test(window.location.search);
  var MAX_FILES = 20;
  var MAX_BYTES = 10 * 1024 * 1024;

  forms.forEach(function (form) {
    var input = form.querySelector('input[type="file"]');
    var links = form.querySelector('[name="slike"]');
    var note = form.querySelector('[data-files-note]');
    var status = form.querySelector('.firme-form__status');
    var error = form.querySelector('.firme-form__error');
    var button = form.querySelector('[type="submit"]');
    var paket = form.querySelector('[name="paket"]');
    var original = note.textContent;
    var uploaded = new Map();
    var label = button.textContent;

    if (sent && status) {
      status.hidden = false;
      form.querySelectorAll('input,select,textarea,button').forEach(function (el) { el.disabled = true; });
    }

    function fail(text) {
      error.textContent = text;
      error.hidden = false;
      button.disabled = false;
      button.textContent = label;
    }

    // Paket B i mesečni paket ne traže slike unapred (Anđela ih snima).
    if (paket) {
      var sync = function () { input.required = paket.value === '' || paket.value.indexOf('Paket A') === 0; };
      paket.addEventListener('change', sync);
      sync();
    }

    input.addEventListener('change', function () {
      var files = Array.from(input.files);
      var problem = '';
      if (files.length > MAX_FILES) problem = 'Izaberite najviše ' + MAX_FILES + ' slika.';
      else if (files.some(function (f) { return f.size > MAX_BYTES; })) problem = 'Svaka slika može imati najviše 10 MB.';
      if (problem) input.value = '';
      note.textContent = problem || (files.length ? 'Izabrano slika: ' + files.length : original);
    });

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      error.hidden = true;
      var files = Array.from(input.files);
      if (files.length && !UPLOAD_URL) return fail('Slanje slika još nije uključeno.');
      button.disabled = true;
      try {
        var urls = [];
        for (var i = 0; i < files.length; i++) {
          button.textContent = 'Šaljemo sliku ' + (i + 1) + ' od ' + files.length;
          if (!uploaded.has(files[i])) {
            var body = new FormData();
            body.append('file', files[i]);
            var res = await fetch(UPLOAD_URL, { method: 'POST', body: body });
            var data = await res.json();
            if (!data.ok) throw new Error(data.error);
            uploaded.set(files[i], data.url);
          }
          urls.push(uploaded.get(files[i]));
        }
        links.value = urls.join('\n');
      } catch (e) {
        return fail('Slike nisu poslate. Proverite vezu i format (JPG, PNG, WebP ili HEIC), pa pokušajte ponovo.');
      }
      if (typeof gtag === 'function') gtag('event', 'form_submit', { form_id: form.id });
      HTMLFormElement.prototype.submit.call(form);
    });
  });
})();
