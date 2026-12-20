# Private approvals

The desktop application and Play use loopback port 4317. The private service on loopback port 4318 is reserved for authenticated approval links, associated uploads and previews, profile proposals and administrator reference crops. Use the individual link produced by the workflow. The root and the former game launcher return 404 for an authenticated request.

The service reads `private-access.json` in the active local catalogue directory. It starts only when enabled. The installation helper `Enable Private Access.cmd` obtains the current Tailscale identity and HTTPS host and writes the local configuration. It does not configure routing. Keep the local settings and all credentials outside the project.

Existing Tailscale Serve routing to 4318 remains private. Do not expose port 4317 or publish private approval links. Keep the configured owner identity and HTTPS origin aligned with the MCP and Grok settings. The service validates identity, request origin and the operation’s CSRF token. Crop approval also checks the configured local desktop origin. Changes to the local configuration require a service restart.

After restoring an older backup, migrate the previous listener settings to the current file name in the catalogue directory without overwriting an existing configuration. The private service has no general Play, catalogue editing or sorting routes. The separate Grok gateway and the ChatGPT tunnel are managed independently.
