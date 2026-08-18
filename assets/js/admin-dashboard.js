(function () {
  "use strict";

  var supa = null; // set once auth passes
  var MEDIA_BUCKET = "media";
  var state = {
    projects: [],
    services: [],
    testimonials: [],
    enquiries: []
  };

  document.addEventListener("DOMContentLoaded", function () {
    window.LaunchpadAdminAuth.requireAdmin(function (authState) {
      supa = window.LaunchpadSupabase.client;
      boot(authState);
    });
  });

  function boot(authState) {
    document.getElementById("authGate").style.display = "none";
    document.getElementById("dashRoot").style.display = "flex";

    document.getElementById("adminEmail").textContent = authState.email;
    document.getElementById("adminInitial").textContent = (authState.email || "A").charAt(0).toUpperCase();

    initNav();
    initSignOut();
    initModal();
    initToast();

    initProjectsPanel();
    initServicesPanel();
    initTestimonialsPanel();
    initEnquiriesPanel();
    initSettingsPanel();

    loadAll();
  }

  function loadAll() {
    loadProjects();
    loadServices();
    loadTestimonials();
    loadEnquiries();
  }

  /* =========================================================
     NAVIGATION
     ========================================================= */
  function initNav() {
    var links = document.querySelectorAll(".sidebar-nav a[data-panel]");
    var panels = document.querySelectorAll("[data-panel-content]");
    var title = document.getElementById("topbarTitle");
    var sidebar = document.getElementById("sidebar");
    var hamburger = document.getElementById("hamburger");

    function show(name) {
      links.forEach(function (l) { l.classList.toggle("active", l.dataset.panel === name); });
      panels.forEach(function (p) { p.classList.toggle("active", p.dataset.panelContent === name); });
      var activeLink = document.querySelector('.sidebar-nav a[data-panel="' + name + '"]');
      if (activeLink) title.textContent = activeLink.textContent.trim().replace(/\d+$/, "").trim();
      sidebar.classList.remove("open");
    }

    links.forEach(function (l) {
      l.addEventListener("click", function (e) {
        e.preventDefault();
        show(l.dataset.panel);
        history.replaceState(null, "", "#" + l.dataset.panel);
      });
    });

    hamburger.addEventListener("click", function () {
      sidebar.classList.toggle("open");
    });

    var initial = (window.location.hash || "#overview").slice(1);
    if (!document.querySelector('.sidebar-nav a[data-panel="' + initial + '"]')) initial = "overview";
    show(initial);
  }

  function initSignOut() {
    document.getElementById("signOutBtn").addEventListener("click", function () {
      window.LaunchpadAdminAuth.signOut("../");
    });
  }

  /* =========================================================
     TOAST
     ========================================================= */
  var toastTimer = null;
  function initToast() {}
  function showToast(msg, kind) {
    var t = document.getElementById("toast");
    document.getElementById("toastMsg").textContent = msg;
    t.className = "toast show" + (kind ? " " + kind : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  /* =========================================================
     MODAL (generic — content injected per use)
     ========================================================= */
  function initModal() {
    var overlay = document.getElementById("modalOverlay");
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });
  }
  function openModal(html) {
    document.getElementById("modalBody").innerHTML = html;
    document.getElementById("modalOverlay").classList.add("open");
  }
  function closeModal() {
    document.getElementById("modalOverlay").classList.remove("open");
    document.getElementById("modalBody").innerHTML = "";
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function closeIconSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  }

  /* =========================================================
     IMAGE UPLOAD HELPER
     Uploads to the "media" bucket, returns {path, publicUrl}.
     ========================================================= */
  function uploadImage(file, folder) {
    var ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    var path = folder + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    return supa.storage
      .from(MEDIA_BUCKET)
      .upload(path, file, { cacheControl: "3600", upsert: false })
      .then(function (res) {
        if (res.error) throw res.error;
        var pub = supa.storage.from(MEDIA_BUCKET).getPublicUrl(path);
        return { path: path, publicUrl: pub.data.publicUrl };
      });
  }

  function wireImageUpload(containerId, onFile) {
    var input = document.getElementById(containerId);
    var preview = document.getElementById(containerId + "-preview");
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast("Image must be under 5MB.", "error");
        input.value = "";
        return;
      }
      var reader = new FileReader();
      reader.onload = function (e) {
        preview.src = e.target.result;
        preview.classList.add("show");
      };
      reader.readAsDataURL(file);
      onFile(file);
    });
  }

  /* =========================================================
     PORTFOLIO PROJECTS
     ========================================================= */
  function initProjectsPanel() {
    document.getElementById("addProjectBtn").addEventListener("click", function () {
      openProjectModal(null);
    });
  }

  function loadProjects() {
    supa
      .from("portfolio_projects")
      .select("*")
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) { showToast("Failed to load projects: " + res.error.message, "error"); return; }
        state.projects = res.data || [];
        renderProjects();
        updateOverviewStats();
      });
  }

  function renderProjects() {
    var body = document.getElementById("projectsBody");
    if (!state.projects.length) {
      body.innerHTML = '<tr><td colspan="4"><div class="empty-state">No projects yet — add your first one.</div></td></tr>';
      return;
    }
    body.innerHTML = state.projects.map(function (p) {
      var thumbStyle = p.image_url ? "background-image:url('" + escapeHtml(p.image_url) + "')" : "";
      return (
        '<tr>' +
        '<td><div class="cell-title"><div class="row-thumb" style="' + thumbStyle + '"></div>' +
        '<div><strong>' + escapeHtml(p.title) + '</strong><div class="cell-sub">' + escapeHtml(p.website_url || "No URL") + '</div></div></div></td>' +
        '<td>' + escapeHtml(p.category || "—") + '</td>' +
        '<td><span class="badge ' + (p.is_published ? "badge-on" : "badge-off") + '">' + (p.is_published ? "Published" : "Draft") + '</span></td>' +
        '<td><div class="row-actions">' +
        '<button class="btn-icon" data-edit="' + p.id + '" title="Edit">' + editSvg() + '</button>' +
        '<button class="btn-icon" data-delete="' + p.id + '" title="Delete">' + trashSvg() + '</button>' +
        '</div></td></tr>'
      );
    }).join("");

    body.querySelectorAll("[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = state.projects.find(function (x) { return x.id === btn.dataset.edit; });
        openProjectModal(p);
      });
    });
    body.querySelectorAll("[data-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        confirmDelete("project", function () { deleteProject(btn.dataset.delete); });
      });
    });
  }

  function openProjectModal(project) {
    var isEdit = !!project;
    var p = project || { title: "", description: "", category: "", website_url: "", image_url: "", is_published: false };

    openModal(
      '<div class="modal-head"><h3>' + (isEdit ? "Edit project" : "Add project") + '</h3>' +
      '<button class="modal-close" id="mClose">' + closeIconSvg() + '</button></div>' +
      '<form id="projectForm">' +
      '<div class="field"><label>Project title</label><input type="text" id="pf-title" required value="' + escapeHtml(p.title) + '"></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>Category</label><input type="text" id="pf-category" placeholder="e.g. Fintech" value="' + escapeHtml(p.category) + '"></div>' +
      '<div class="field"><label>Website URL</label><input type="url" id="pf-url" placeholder="https://…" value="' + escapeHtml(p.website_url) + '"></div>' +
      '</div>' +
      '<div class="field"><label>Description</label><textarea id="pf-desc" rows="3">' + escapeHtml(p.description) + '</textarea></div>' +
      '<div class="field"><label>Project image</label>' +
      '<div class="image-upload">' +
      '<img class="image-preview' + (p.image_url ? " show" : "") + '" id="pf-image-preview" src="' + escapeHtml(p.image_url || "") + '">' +
      '<div class="upload-hint">Click or drop an image (max 5MB)</div>' +
      '<input type="file" id="pf-image" accept="image/*">' +
      '</div></div>' +
      '<div class="checkbox-field"><input type="checkbox" id="pf-published" ' + (p.is_published ? "checked" : "") + '><label for="pf-published">Published (visible on public site)</label></div>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="mCancel">Cancel</button>' +
      '<button type="submit" class="btn btn-primary" id="pfSave">' + (isEdit ? "Save changes" : "Add project") + '</button>' +
      '</div></form>'
    );

    document.getElementById("mClose").addEventListener("click", closeModal);
    document.getElementById("mCancel").addEventListener("click", closeModal);

    var pendingFile = null;
    wireImageUpload("pf-image", function (file) { pendingFile = file; });

    document.getElementById("projectForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var saveBtn = document.getElementById("pfSave");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";

      var payload = {
        title: document.getElementById("pf-title").value.trim(),
        category: document.getElementById("pf-category").value.trim() || null,
        website_url: document.getElementById("pf-url").value.trim() || null,
        description: document.getElementById("pf-desc").value.trim() || null,
        is_published: document.getElementById("pf-published").checked
      };

      if (!payload.title) {
        showToast("Title is required.", "error");
        saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add project";
        return;
      }

      var uploadPromise = pendingFile ? uploadImage(pendingFile, "portfolio") : Promise.resolve(null);

      uploadPromise
        .then(function (uploaded) {
          if (uploaded) { payload.image_path = uploaded.path; payload.image_url = uploaded.publicUrl; }
          if (isEdit) {
            return supa.from("portfolio_projects").update(payload).eq("id", p.id);
          } else {
            payload.sort_order = state.projects.length;
            return supa.from("portfolio_projects").insert([payload]);
          }
        })
        .then(function (res) {
          if (res.error) throw res.error;
          closeModal();
          showToast(isEdit ? "Project updated." : "Project added.", "success");
          loadProjects();
        })
        .catch(function (err) {
          showToast("Save failed: " + (err.message || err), "error");
          saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add project";
        });
    });
  }

  function deleteProject(id) {
    supa.from("portfolio_projects").delete().eq("id", id).then(function (res) {
      if (res.error) { showToast("Delete failed: " + res.error.message, "error"); return; }
      showToast("Project deleted.", "success");
      loadProjects();
    });
  }

  /* =========================================================
     SERVICES
     ========================================================= */
  function initServicesPanel() {
    document.getElementById("addServiceBtn").addEventListener("click", function () {
      openServiceModal(null);
    });
  }

  function loadServices() {
    supa
      .from("services")
      .select("*")
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) { showToast("Failed to load services: " + res.error.message, "error"); return; }
        state.services = res.data || [];
        renderServices();
        updateOverviewStats();
      });
  }

  function renderServices() {
    var body = document.getElementById("servicesBody");
    if (!state.services.length) {
      body.innerHTML = '<tr><td colspan="4"><div class="empty-state">No services yet — add your first one.</div></td></tr>';
      return;
    }
    body.innerHTML = state.services.map(function (s) {
      return (
        '<tr>' +
        '<td><div class="cell-title"><div><strong>' + escapeHtml(s.title) + '</strong><div class="cell-sub">' + escapeHtml((s.description || "").slice(0, 60)) + '</div></div></div></td>' +
        '<td>' + (window.LaunchpadIcons ? window.LaunchpadIcons.svg(s.icon) : s.icon) + '</td>' +
        '<td><span class="badge ' + (s.is_published ? "badge-on" : "badge-off") + '">' + (s.is_published ? "Published" : "Draft") + '</span></td>' +
        '<td><div class="row-actions">' +
        '<button class="btn-icon" data-edit="' + s.id + '" title="Edit">' + editSvg() + '</button>' +
        '<button class="btn-icon" data-delete="' + s.id + '" title="Delete">' + trashSvg() + '</button>' +
        '</div></td></tr>'
      );
    }).join("");

    body.querySelectorAll("[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = state.services.find(function (x) { return x.id === btn.dataset.edit; });
        openServiceModal(s);
      });
    });
    body.querySelectorAll("[data-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        confirmDelete("service", function () { deleteService(btn.dataset.delete); });
      });
    });
  }

  function openServiceModal(service) {
    var isEdit = !!service;
    var s = service || { title: "", description: "", icon: "design", is_published: true };
    var icons = window.LaunchpadIcons ? window.LaunchpadIcons.keys : ["design"];

    openModal(
      '<div class="modal-head"><h3>' + (isEdit ? "Edit service" : "Add service") + '</h3>' +
      '<button class="modal-close" id="mClose">' + closeIconSvg() + '</button></div>' +
      '<form id="serviceForm">' +
      '<div class="field"><label>Title</label><input type="text" id="sf-title" required value="' + escapeHtml(s.title) + '"></div>' +
      '<div class="field"><label>Description</label><textarea id="sf-desc" rows="3">' + escapeHtml(s.description) + '</textarea></div>' +
      '<div class="field"><label>Icon</label><div class="icon-picker" id="sf-icons">' +
      icons.map(function (key) {
        return '<div class="icon-option' + (key === s.icon ? " selected" : "") + '" data-icon="' + key + '">' + window.LaunchpadIcons.svg(key) + '</div>';
      }).join("") +
      '</div></div>' +
      '<div class="checkbox-field"><input type="checkbox" id="sf-published" ' + (s.is_published ? "checked" : "") + '><label for="sf-published">Published (visible on public site)</label></div>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="mCancel">Cancel</button>' +
      '<button type="submit" class="btn btn-primary" id="sfSave">' + (isEdit ? "Save changes" : "Add service") + '</button>' +
      '</div></form>'
    );

    document.getElementById("mClose").addEventListener("click", closeModal);
    document.getElementById("mCancel").addEventListener("click", closeModal);

    var selectedIcon = s.icon;
    document.querySelectorAll("#sf-icons .icon-option").forEach(function (opt) {
      opt.addEventListener("click", function () {
        document.querySelectorAll("#sf-icons .icon-option").forEach(function (o) { o.classList.remove("selected"); });
        opt.classList.add("selected");
        selectedIcon = opt.dataset.icon;
      });
    });

    document.getElementById("serviceForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var saveBtn = document.getElementById("sfSave");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";

      var payload = {
        title: document.getElementById("sf-title").value.trim(),
        description: document.getElementById("sf-desc").value.trim() || null,
        icon: selectedIcon || "design",
        is_published: document.getElementById("sf-published").checked
      };

      if (!payload.title) {
        showToast("Title is required.", "error");
        saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add service";
        return;
      }

      var req = isEdit
        ? supa.from("services").update(payload).eq("id", s.id)
        : supa.from("services").insert([Object.assign({ sort_order: state.services.length }, payload)]);

      req.then(function (res) {
        if (res.error) { showToast("Save failed: " + res.error.message, "error"); saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add service"; return; }
        closeModal();
        showToast(isEdit ? "Service updated." : "Service added.", "success");
        loadServices();
      });
    });
  }

  function deleteService(id) {
    supa.from("services").delete().eq("id", id).then(function (res) {
      if (res.error) { showToast("Delete failed: " + res.error.message, "error"); return; }
      showToast("Service deleted.", "success");
      loadServices();
    });
  }

  /* =========================================================
     TESTIMONIALS
     ========================================================= */
  function initTestimonialsPanel() {
    document.getElementById("addTestimonialBtn").addEventListener("click", function () {
      openTestimonialModal(null);
    });
  }

  function loadTestimonials() {
    supa
      .from("testimonials")
      .select("*")
      .order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) { showToast("Failed to load testimonials: " + res.error.message, "error"); return; }
        state.testimonials = res.data || [];
        renderTestimonials();
        updateOverviewStats();
      });
  }

  function renderTestimonials() {
    var body = document.getElementById("testimonialsBody");
    if (!state.testimonials.length) {
      body.innerHTML = '<tr><td colspan="4"><div class="empty-state">No testimonials yet — add your first one.</div></td></tr>';
      return;
    }
    body.innerHTML = state.testimonials.map(function (t) {
      var thumbStyle = t.image_url ? "background-image:url('" + escapeHtml(t.image_url) + "');border-radius:50%;" : "border-radius:50%;";
      return (
        '<tr>' +
        '<td><div class="cell-title"><div class="row-thumb" style="' + thumbStyle + '"></div>' +
        '<div><strong>' + escapeHtml(t.customer_name) + '</strong><div class="cell-sub">' + escapeHtml(t.business_name || "") + '</div></div></div></td>' +
        '<td class="cell-sub">' + escapeHtml((t.quote || "").slice(0, 70)) + (t.quote && t.quote.length > 70 ? "…" : "") + '</td>' +
        '<td><span class="badge ' + (t.is_published ? "badge-on" : "badge-off") + '">' + (t.is_published ? "Published" : "Draft") + '</span></td>' +
        '<td><div class="row-actions">' +
        '<button class="btn-icon" data-edit="' + t.id + '" title="Edit">' + editSvg() + '</button>' +
        '<button class="btn-icon" data-delete="' + t.id + '" title="Delete">' + trashSvg() + '</button>' +
        '</div></td></tr>'
      );
    }).join("");

    body.querySelectorAll("[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = state.testimonials.find(function (x) { return x.id === btn.dataset.edit; });
        openTestimonialModal(t);
      });
    });
    body.querySelectorAll("[data-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        confirmDelete("testimonial", function () { deleteTestimonial(btn.dataset.delete); });
      });
    });
  }

  function openTestimonialModal(testimonial) {
    var isEdit = !!testimonial;
    var t = testimonial || { customer_name: "", business_name: "", quote: "", image_url: "", is_published: true };

    openModal(
      '<div class="modal-head"><h3>' + (isEdit ? "Edit testimonial" : "Add testimonial") + '</h3>' +
      '<button class="modal-close" id="mClose">' + closeIconSvg() + '</button></div>' +
      '<form id="testimonialForm">' +
      '<div class="field-row">' +
      '<div class="field"><label>Customer name</label><input type="text" id="tf-name" required value="' + escapeHtml(t.customer_name) + '"></div>' +
      '<div class="field"><label>Business name</label><input type="text" id="tf-business" value="' + escapeHtml(t.business_name) + '"></div>' +
      '</div>' +
      '<div class="field"><label>Quote</label><textarea id="tf-quote" rows="3" required>' + escapeHtml(t.quote) + '</textarea></div>' +
      '<div class="field"><label>Customer photo</label>' +
      '<div class="image-upload">' +
      '<img class="image-preview' + (t.image_url ? " show" : "") + '" id="tf-image-preview" src="' + escapeHtml(t.image_url || "") + '">' +
      '<div class="upload-hint">Click or drop an image (max 5MB)</div>' +
      '<input type="file" id="tf-image" accept="image/*">' +
      '</div></div>' +
      '<div class="checkbox-field"><input type="checkbox" id="tf-published" ' + (t.is_published ? "checked" : "") + '><label for="tf-published">Published (visible on public site)</label></div>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="mCancel">Cancel</button>' +
      '<button type="submit" class="btn btn-primary" id="tfSave">' + (isEdit ? "Save changes" : "Add testimonial") + '</button>' +
      '</div></form>'
    );

    document.getElementById("mClose").addEventListener("click", closeModal);
    document.getElementById("mCancel").addEventListener("click", closeModal);

    var pendingFile = null;
    wireImageUpload("tf-image", function (file) { pendingFile = file; });

    document.getElementById("testimonialForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var saveBtn = document.getElementById("tfSave");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";

      var payload = {
        customer_name: document.getElementById("tf-name").value.trim(),
        business_name: document.getElementById("tf-business").value.trim() || null,
        quote: document.getElementById("tf-quote").value.trim(),
        is_published: document.getElementById("tf-published").checked
      };

      if (!payload.customer_name || !payload.quote) {
        showToast("Name and quote are required.", "error");
        saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add testimonial";
        return;
      }

      var uploadPromise = pendingFile ? uploadImage(pendingFile, "testimonials") : Promise.resolve(null);

      uploadPromise
        .then(function (uploaded) {
          if (uploaded) { payload.image_path = uploaded.path; payload.image_url = uploaded.publicUrl; }
          if (isEdit) {
            return supa.from("testimonials").update(payload).eq("id", t.id);
          } else {
            payload.sort_order = state.testimonials.length;
            return supa.from("testimonials").insert([payload]);
          }
        })
        .then(function (res) {
          if (res.error) throw res.error;
          closeModal();
          showToast(isEdit ? "Testimonial updated." : "Testimonial added.", "success");
          loadTestimonials();
        })
        .catch(function (err) {
          showToast("Save failed: " + (err.message || err), "error");
          saveBtn.disabled = false; saveBtn.textContent = isEdit ? "Save changes" : "Add testimonial";
        });
    });
  }

  function deleteTestimonial(id) {
    supa.from("testimonials").delete().eq("id", id).then(function (res) {
      if (res.error) { showToast("Delete failed: " + res.error.message, "error"); return; }
      showToast("Testimonial deleted.", "success");
      loadTestimonials();
    });
  }

  /* =========================================================
     CONTACT ENQUIRIES
     ========================================================= */
  function initEnquiriesPanel() {}

  function loadEnquiries() {
    supa
      .from("contact_enquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .then(function (res) {
        if (res.error) { showToast("Failed to load enquiries: " + res.error.message, "error"); return; }
        state.enquiries = res.data || [];
        renderEnquiries();
        renderOverviewEnquiries();
        updateOverviewStats();
        updateEnquiryBadge();
      });
  }

  function updateEnquiryBadge() {
    var unread = state.enquiries.filter(function (e) { return !e.is_read; }).length;
    var badge = document.getElementById("enquiryBadge");
    if (unread > 0) { badge.textContent = unread; badge.style.display = "inline-flex"; }
    else { badge.style.display = "none"; }
  }

  function renderEnquiries() {
    var body = document.getElementById("enquiriesBody");
    if (!state.enquiries.length) {
      body.innerHTML = '<tr><td colspan="5"><div class="empty-state">No enquiries yet.</div></td></tr>';
      return;
    }
    body.innerHTML = state.enquiries.map(function (en) {
      return (
        '<tr>' +
        '<td><div class="cell-title"><div><strong>' + escapeHtml(en.name) + '</strong>' +
        (en.is_read ? "" : ' <span class="badge badge-unread" style="margin-left:6px;">New</span>') +
        '<div class="cell-sub">' + escapeHtml(en.business || "") + '</div></div></div></td>' +
        '<td class="cell-sub">' + escapeHtml(en.email) + (en.phone ? "<br>" + escapeHtml(en.phone) : "") + '</td>' +
        '<td class="cell-sub">' + escapeHtml((en.message || "").slice(0, 60)) + (en.message && en.message.length > 60 ? "…" : "") + '</td>' +
        '<td class="cell-sub">' + formatDate(en.created_at) + '</td>' +
        '<td><div class="row-actions">' +
        '<button class="btn-icon" data-view="' + en.id + '" title="View">' + eyeSvg() + '</button>' +
        '<button class="btn-icon" data-delete="' + en.id + '" title="Delete">' + trashSvg() + '</button>' +
        '</div></td></tr>'
      );
    }).join("");

    body.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var en = state.enquiries.find(function (x) { return x.id === btn.dataset.view; });
        openEnquiryModal(en);
      });
    });
    body.querySelectorAll("[data-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        confirmDelete("enquiry", function () { deleteEnquiry(btn.dataset.delete); });
      });
    });
  }

  function renderOverviewEnquiries() {
    var body = document.getElementById("overviewEnquiriesBody");
    var recent = state.enquiries.slice(0, 5);
    if (!recent.length) {
      body.innerHTML = '<tr><td colspan="4"><div class="empty-state">No enquiries yet.</div></td></tr>';
      return;
    }
    body.innerHTML = recent.map(function (en) {
      return (
        '<tr><td>' + escapeHtml(en.name) + '</td><td class="cell-sub">' + escapeHtml(en.email) + '</td>' +
        '<td class="cell-sub">' + escapeHtml((en.message || "").slice(0, 50)) + '…</td>' +
        '<td class="cell-sub">' + formatDate(en.created_at) + '</td></tr>'
      );
    }).join("");
  }

  function openEnquiryModal(en) {
    openModal(
      '<div class="modal-head"><h3>Enquiry from ' + escapeHtml(en.name) + '</h3>' +
      '<button class="modal-close" id="mClose">' + closeIconSvg() + '</button></div>' +
      '<div class="enquiry-detail">' +
      '<dl>' +
      '<dt>Name</dt><dd>' + escapeHtml(en.name) + '</dd>' +
      '<dt>Business</dt><dd>' + escapeHtml(en.business || "—") + '</dd>' +
      '<dt>Email</dt><dd><a href="mailto:' + escapeHtml(en.email) + '">' + escapeHtml(en.email) + '</a></dd>' +
      '<dt>Phone</dt><dd>' + escapeHtml(en.phone || "—") + '</dd>' +
      '<dt>Received</dt><dd>' + formatDate(en.created_at, true) + '</dd>' +
      '</dl>' +
      '<div class="enquiry-message">' + escapeHtml(en.message) + '</div>' +
      '</div>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-danger" id="eDelete">Delete</button>' +
      '<a class="btn btn-primary" href="mailto:' + escapeHtml(en.email) + '">Reply by email</a>' +
      '</div>'
    );
    document.getElementById("mClose").addEventListener("click", closeModal);
    document.getElementById("eDelete").addEventListener("click", function () {
      closeModal();
      confirmDelete("enquiry", function () { deleteEnquiry(en.id); });
    });

    if (!en.is_read) {
      supa.from("contact_enquiries").update({ is_read: true }).eq("id", en.id).then(function () {
        en.is_read = true;
        renderEnquiries();
        updateEnquiryBadge();
        updateOverviewStats();
      });
    }
  }

  function deleteEnquiry(id) {
    supa.from("contact_enquiries").delete().eq("id", id).then(function (res) {
      if (res.error) { showToast("Delete failed: " + res.error.message, "error"); return; }
      showToast("Enquiry deleted.", "success");
      loadEnquiries();
    });
  }

  /* =========================================================
     SETTINGS
     ========================================================= */
  function initSettingsPanel() {
    supa.from("site_settings").select("*").then(function (res) {
      if (res.error) return;
      (res.data || []).forEach(function (row) {
        var input = document.getElementById("set-" + row.key);
        if (input) {
          var val = row.value;
          try { if (typeof val === "string" && val.startsWith('"')) val = JSON.parse(val); } catch (e) {}
          input.value = typeof val === "string" ? val : (val || "");
        }
      });
    });

    document.getElementById("settingsForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("settingsMsg");
      var btn = document.getElementById("settingsSaveBtn");
      btn.disabled = true; btn.textContent = "Saving…";
      msg.textContent = ""; msg.className = "form-msg";

      var keys = ["contact_email", "contact_phone", "social_twitter", "social_linkedin"];
      var rows = keys.map(function (k) {
        return { key: k, value: JSON.stringify(document.getElementById("set-" + k).value.trim()) };
      });

      supa.from("site_settings").upsert(rows, { onConflict: "key" }).then(function (res) {
        btn.disabled = false; btn.textContent = "Save settings";
        if (res.error) {
          msg.textContent = "Save failed: " + res.error.message;
          msg.className = "form-msg error";
          return;
        }
        msg.textContent = "Settings saved.";
        msg.className = "form-msg success";
      });
    });
  }

  /* =========================================================
     OVERVIEW STATS
     ========================================================= */
  function updateOverviewStats() {
    document.getElementById("statProjects").textContent = state.projects.length;
    document.getElementById("statServices").textContent = state.services.length;
    document.getElementById("statTestimonials").textContent = state.testimonials.length;
    document.getElementById("statEnquiries").textContent = state.enquiries.filter(function (e) { return !e.is_read; }).length;
  }

  /* =========================================================
     CONFIRM DELETE (small inline modal, reused everywhere)
     ========================================================= */
  function confirmDelete(label, onConfirm) {
    openModal(
      '<div class="modal-head"><h3>Delete ' + label + '?</h3>' +
      '<button class="modal-close" id="mClose">' + closeIconSvg() + '</button></div>' +
      '<p style="color:var(--text-muted);font-size:14px;margin-bottom:20px;">This can\'t be undone.</p>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="mCancel">Cancel</button>' +
      '<button type="button" class="btn btn-danger" id="mConfirm">Delete</button>' +
      '</div>'
    );
    document.getElementById("mClose").addEventListener("click", closeModal);
    document.getElementById("mCancel").addEventListener("click", closeModal);
    document.getElementById("mConfirm").addEventListener("click", function () {
      closeModal();
      onConfirm();
    });
  }

  /* =========================================================
     ICONS + FORMATTING
     ========================================================= */
  function editSvg() {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
  }
  function trashSvg() {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>';
  }
  function eyeSvg() {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  }
  function formatDate(iso, withTime) {
    if (!iso) return "—";
    var d = new Date(iso);
    var opts = withTime
      ? { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
      : { year: "numeric", month: "short", day: "numeric" };
    return d.toLocaleDateString(undefined, opts);
  }
})();
