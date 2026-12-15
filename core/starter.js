const starter = {
  dirs: ["Integrations", "Database", "Java snippets"],
  notes: {
    "Integrations/Webhook verification.md": `Verify incoming webhook requests using HMAC-SHA256 before processing the payload.
## Request headers
| Header | Description | Required |
| --- | --- | --- |
| X-Signature | Hex-encoded HMAC signature | Yes |
| X-Timestamp | Unix timestamp in seconds | Yes |
| X-Event-ID | Unique event identifier | No |
## Signature verification
\`\`\`java
String message = timestamp + "." + rawBody;
Mac mac = Mac.getInstance("HmacSHA256");
mac.init(new SecretKeySpec(secret, "HmacSHA256"));

byte[] expected = mac.doFinal(message.getBytes(UTF_8));
return MessageDigest.isEqual(expected, HexFormat.of().parseHex(signature));
\`\`\`
!> Use the raw request body. Parsing and re-serializing JSON can change the signature.
## Implementation checklist
- [x] Verify the signature before parsing the payload
- [ ] Reject stale timestamps
- [ ] Deduplicate events by ID`,
    "Integrations/Payment API.md":
      '## Create payment\nPOST /v1/payments\n```json\n{ "amount": 50000, "currency": "VND" }\n```',
    "Integrations/OAuth flow.md":
      "## Authorization code\n```mermaid\nsequenceDiagram\nClient->>Server: Authorization code\nServer-->>Client: Access token\n```",
    "Database/Oracle queries.md": "```sql\nSELECT SYSDATE FROM dual;\n```",
    "Database/MySQL indexes.md": "```sql\nSHOW INDEX FROM orders;\n```",
    "Java snippets/HTTP client.md":
      "```java\nvar client = HttpClient.newHttpClient();\n```",
    "Getting started.md":
      "## Welcome to DevDock\nThese example notes live in this browser. Connect a folder in Settings to edit your Markdown files directly.\n- Type / on a blank line to insert a block.\n- Ctrl + Enter exits a code block.\n- Ctrl + J opens tools alongside a note.\n- Ctrl + K searches your workspace.\n- Ctrl + S saves now.\n!> Export a ZIP before clearing site data.",
  },
};
