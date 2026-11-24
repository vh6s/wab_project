<#macro content>
  <#if client?? && client.baseUrl?has_content>
    <footer class="dk-login-footer">
      <a href="${client.baseUrl}" class="dk-back-link">&larr; Zpět na Deskoverz</a>
    </footer>
  </#if>
</#macro>
