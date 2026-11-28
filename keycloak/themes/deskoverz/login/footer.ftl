<#macro content>
  <#if client?? && client.baseUrl?has_content>
    <a href="${client.baseUrl}" class="dk-back-link" aria-label="Zpět na Deskoverz">
      <span class="dk-back-link__arrow" aria-hidden="true">&larr;</span>
      <span class="dk-back-link__text">Zpět na Deskoverz</span>
    </a>
  </#if>
  <nav class="dk-auth-switcher" aria-label="Přepnout mezi přihlášením a registrací">
    <#if url.loginUrl?? && url.loginUrl?has_content>
      <a href="${url.loginUrl}" class="dk-auth-switcher__link dk-auth-switcher__login">Přihlásit se</a>
    </#if>
    <#if url.registrationUrl?? && url.registrationUrl?has_content>
      <a href="${url.registrationUrl}" class="dk-auth-switcher__link dk-auth-switcher__register">Zaregistrovat se</a>
    </#if>
  </nav>
</#macro>
