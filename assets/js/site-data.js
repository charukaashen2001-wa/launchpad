(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var sb = window.LaunchpadSupabase;
    if (!sb || !sb.isConfigured) return; // keep the static fallback markup as-is

    loadServices(sb.client);
    loadPortfolio(sb.client);
    loadTestimonials(sb.client);
  });

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function arrowSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M17 7H7M17 7V17"/></svg>';
  }

  var PROJECT_GRADIENTS = [
    "linear-gradient(135deg,#2a2f6b,#5b7fff 60%,#4fd8e8)",
    "linear-gradient(135deg,#3a2a5c,#8b6eff 55%,#2a2f6b)",
    "linear-gradient(135deg,#1f4a4d,#4fd8e8 55%,#16161d)",
    "linear-gradient(135deg,#4a2a2a,#ff8a5b 55%,#5b7fff)"
  ];

  /* ---------------- Services ---------------- */
  function loadServices(client) {
    client
      .from("services")
      .select("id,title,description,icon,sort_order")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) {
          console.warn("[Launchpad] services load failed:", res.error.message);
          return;
        }
        var rows = res.data || [];
        if (!rows.length) return; // keep static fallback

        var grid = document.getElementById("servicesGrid");
        if (!grid) return;

        grid.innerHTML = rows
          .map(function (row, i) {
            var num = String(i + 1).padStart(2, "0");
            var iconSvg = window.LaunchpadIcons ? window.LaunchpadIcons.svg(row.icon) : "";
            return (
              '<div class="service-card" data-cursor="hover">' +
              '<div class="service-num mono">' + num + "</div>" +
              '<div class="service-icon">' + iconSvg + "</div>" +
              "<h3>" + escapeHtml(row.title) + "</h3>" +
              "<p>" + escapeHtml(row.description) + "</p>" +
              '<div class="service-arrow">' + arrowSvg() + "</div>" +
              "</div>"
            );
          })
          .join("");

        rebindAnimations({
          reveal: [], // service-card itself isn't a .reveal target (parent grid is reveal-scale)
          glow: grid.querySelectorAll(".service-card"),
          cursor: grid.querySelectorAll('[data-cursor="hover"]')
        });
      })
      .catch(function (err) {
        console.warn("[Launchpad] services load error:", err);
      });
  }

  /* ---------------- Portfolio ---------------- */
  function loadPortfolio(client) {
    client
      .from("portfolio_projects")
      .select("id,title,description,category,website_url,image_url,sort_order")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) {
          console.warn("[Launchpad] portfolio load failed:", res.error.message);
          return;
        }
        var rows = res.data || [];
        if (!rows.length) return;

        var grid = document.getElementById("portfolioGrid");
        if (!grid) return;

        grid.innerHTML = rows
          .map(function (row, i) {
            var mediaStyle = row.image_url
              ? 'background-image:url(\'' + row.image_url.replace(/'/g, "%27") + "');background-size:cover;background-position:center;"
              : "background:" + PROJECT_GRADIENTS[i % PROJECT_GRADIENTS.length] + ";";
            var wrapOpen = row.website_url
              ? '<a class="project-card reveal" data-cursor="view" href="' + escapeHtml(row.website_url) + '" target="_blank" rel="noopener noreferrer">'
              : '<div class="project-card reveal" data-cursor="view">';
            var wrapClose = row.website_url ? "</a>" : "</div>";

            return (
              wrapOpen +
              '<div class="project-media" style="' + mediaStyle + '"></div>' +
              '<div class="project-overlay"></div>' +
              (row.category ? '<span class="project-tag mono">' + escapeHtml(row.category) + "</span>" : "") +
              '<div class="project-info">' +
              "<div><h3>" + escapeHtml(row.title) + "</h3><span>" + escapeHtml(row.description) + "</span></div>" +
              '<div class="project-arrow">' + arrowSvg() + "</div>" +
              "</div>" +
              wrapClose
            );
          })
          .join("");

        rebindAnimations({
          reveal: grid.querySelectorAll(".reveal"),
          tilt: grid.querySelectorAll(".project-card"),
          glow: grid.querySelectorAll(".project-card"),
          cursor: grid.querySelectorAll('[data-cursor="view"]')
        });
      })
      .catch(function (err) {
        console.warn("[Launchpad] portfolio load error:", err);
      });
  }

  /* ---------------- Testimonials ---------------- */
  function loadTestimonials(client) {
    client
      .from("testimonials")
      .select("id,customer_name,business_name,quote,image_url,sort_order")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) {
          console.warn("[Launchpad] testimonials load failed:", res.error.message);
          return;
        }
        var rows = res.data || [];
        if (!rows.length) return;

        var grid = document.getElementById("testimonialsGrid");
        if (!grid) return;

        grid.innerHTML = rows
          .map(function (row) {
            var avatarStyle = row.image_url
              ? "background-image:url('" + row.image_url.replace(/'/g, "%27") + "');background-size:cover;background-position:center;"
              : "";
            return (
              '<div class="testimonial-card reveal">' +
              '<div class="testimonial-quote"><span class="q">&ldquo;</span>' + escapeHtml(row.quote) + "</div>" +
              '<div class="testimonial-person"><div class="avatar" style="' + avatarStyle + '"></div><div><strong>' +
              escapeHtml(row.customer_name) + "</strong><span>" +
              escapeHtml(row.business_name || "") + "</span></div></div>" +
              "</div>"
            );
          })
          .join("");

        rebindAnimations({
          reveal: grid.querySelectorAll(".reveal"),
          glow: grid.querySelectorAll(".testimonial-card")
        });
      })
      .catch(function (err) {
        console.warn("[Launchpad] testimonials load error:", err);
      });
  }

  /* ---------------- Re-attach the existing animation engine to new nodes ---------------- */
  function rebindAnimations(opts) {
    var ui = window.LaunchpadUI;
    if (!ui) return;
    if (opts.reveal && opts.reveal.length) ui.observeReveal(opts.reveal);
    if (opts.glow && opts.glow.length) ui.initCardGlowFor(opts.glow);
    if (opts.tilt && opts.tilt.length) ui.initTiltFor(opts.tilt);
    if (opts.cursor && opts.cursor.length) ui.bindCursorTargetsFor(opts.cursor);
  }
})();
