export type InviteRole = 'admin' | 'editor' | 'viewer';

const ROLE_LABEL: Record<InviteRole, string> = {
  admin: 'administrador',
  editor: 'editor',
  viewer: 'visor',
};

export function inviteEmail(opts: { orgName: string; role: InviteRole; url: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const org = opts.orgName.trim() || 'SEO Workspace';
  const role = ROLE_LABEL[opts.role];
  const subject = `Te invitaron a ${org}`;
  const text = [
    `Te invitaron a ${org} como ${role}.`,
    '',
    'Acepta la invitación y crea tu contraseña en:',
    opts.url,
    '',
    'Si no esperabas este correo, puedes ignorarlo.',
  ].join('\n');
  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f6f6f4;font:16px/1.5 system-ui,sans-serif;color:#1a1a18">
    <p>Te invitaron a <strong>${escapeHtml(org)}</strong> como ${escapeHtml(role)}.</p>
    <p><a href="${escapeAttr(opts.url)}" style="display:inline-block;padding:10px 16px;background:#1a1a18;color:#fff;text-decoration:none;border-radius:6px">Aceptar invitación</a></p>
    <p style="color:#5c5c56;font-size:13px">Si el botón no funciona, copia este enlace:<br />${escapeHtml(opts.url)}</p>
  </body>
</html>`;
  return { subject, html, text };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replaceAll("'", '&#39;');
}
