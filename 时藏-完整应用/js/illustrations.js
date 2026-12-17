/* Eight watercolour companion cut-outs, taken directly from the supplied sheet. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});

  function avatarSVG(id) {
    const meta = B.avatarMeta ? B.avatarMeta(id) : B.AVATARS[0];
    const key = (B.AVATARS && B.AVATARS.some(function (a) { return a.id === meta.id; })) ? meta.id : 'cloud';
    const companion = B.escape ? B.escape(B.companionName ? B.companionName() : '墨墨') : '墨墨';
    const label = B.escape ? B.escape(meta.name) : meta.name;
    return '<img class="avatar-svg avatar-img avatar-' + key + '" src="' + meta.src + '" alt="馆灵' + companion + ' · ' + label + '" draggable="false">';
  }

  B.avatarSVG = avatarSVG;
  B.currentAvatarSVG = function () {
    const id = (B.state && B.state.profile && B.state.profile.avatar) || 'cloud';
    return avatarSVG(id);
  };
  B.avatarDataURL = function (id) {
    return B.avatarMeta(id).src;
  };
  B.petSVG = B.currentAvatarSVG;
})();
