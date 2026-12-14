# 0013 — Known placeholders

- `metadata.title` is only expected to be a string.
- Placeholders now all share one module and behave consistently: each is known by name, every occurrence is filled, and unknown `{{…}}` comments are left alone.
- Every value written into a placeholder is escaped for where it lands, so metadata is text: an entity such as `&amp;` shows as written.
