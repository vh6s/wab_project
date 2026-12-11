<#macro show social>
  <div class="dk-social-section">
    <div class="dk-social-divider">
      <span>${msg("identity-provider-login-label")}</span>
    </div>
    <div id="kc-social-providers" class="dk-social-list">
      <#list social.providers as p>
        <a
          id="social-${p.alias}"
          class="dk-social-btn"
          href="${p.loginUrl}"
          aria-label="<#if p.alias == 'google'>Pokračovat přes Google<#else>${p.displayName!}</#if>"
        >
          <#if p.alias == "google">
            <svg class="dk-social-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"/>
              <path fill="#34A853" d="M3.6 7.5l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5z"/>
              <path fill="#FBBC05" d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.9 1-3.3 1-3.8 0-5.1-2.5-5.4-3.8l-3.2 2.4c1.6 3.1 4.8 5.1 8.6 5.1z"/>
              <path fill="#4285F4" d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3.1l2.9 2.4c1.7-1.6 2.9-4 2.9-7.8z"/>
            </svg>
            <span>Pokračovat přes Google</span>
          <#else>
            <span>${p.displayName!}</span>
          </#if>
        </a>
      </#list>
    </div>
  </div>
</#macro>
