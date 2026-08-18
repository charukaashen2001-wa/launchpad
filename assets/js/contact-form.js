(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("contactForm");
    if (!form) return;

    var statusEl = document.getElementById("formStatus");
    var submitBtn = document.getElementById("formSubmitBtn");
    var submitLabel = submitBtn ? submitBtn.querySelector(".btn-label") : null;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      setStatus("", "");

      var data = {
        name: form.name.value.trim(),
        business: form.business.value.trim(),
        email: form.email.value.trim(),
        phone: form.phone.value.trim(),
        message: form.message.value.trim(),
        website: form.website.value.trim() // honeypot
      };

      var validationError = validate(data);
      if (validationError) {
        setStatus(validationError, "error");
        return;
      }

      // Honeypot tripped: silently "succeed" without writing anything.
      if (data.website) {
        form.reset();
        setStatus("Thanks — we'll be in touch shortly.", "success");
        return;
      }

      var sb = window.LaunchpadSupabase;
      if (!sb || !sb.isConfigured) {
        setStatus(
          "This form isn't connected yet — the site owner needs to configure Supabase (see assets/js/config.js).",
          "error"
        );
        return;
      }

      setSubmitting(true);

      sb.client
        .from("contact_enquiries")
        .insert([
          {
            name: data.name,
            business: data.business || null,
            email: data.email,
            phone: data.phone || null,
            message: data.message
          }
        ])
        .then(function (res) {
          setSubmitting(false);
          if (res.error) {
            console.error("[Launchpad] contact insert failed:", res.error.message);
            setStatus("Something went wrong sending your message. Please try again or email us directly.", "error");
            return;
          }
          form.reset();
          setStatus("Thanks — we'll reply within one business day.", "success");
        })
        .catch(function (err) {
          setSubmitting(false);
          console.error("[Launchpad] contact insert error:", err);
          setStatus("Something went wrong sending your message. Please try again or email us directly.", "error");
        });
    });

    function validate(data) {
      if (!data.name) return "Please enter your name.";
      if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        return "Please enter a valid email address.";
      }
      if (!data.message || data.message.length < 10) {
        return "Please add a few more details to your message.";
      }
      if (data.name.length > 200 || data.email.length > 200 || data.message.length > 5000) {
        return "One of the fields is too long.";
      }
      return null;
    }

    function setStatus(msg, kind) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = "form-status" + (kind ? " " + kind : "");
    }

    function setSubmitting(isSubmitting) {
      if (!submitBtn) return;
      submitBtn.disabled = isSubmitting;
      if (submitLabel) submitLabel.textContent = isSubmitting ? "Sending..." : "Send message";
    }
  });
})();
