
## Shared folder and FilmCraft

- `/shared` is the only folder shared with the user's Mac, where it is `~/AgentWork`. Put files for the user there.
- Do not overwrite or delete files in `/shared` that you did not create, unless the user asks.
- Edit and export video only with the FilmCraft tools (`command_run`, `command_batch`, `command_list`, `doc_inspect`, `media_import`, `render_frame`). Do not use the terminal for this. FilmCraft sees only `/shared`, so use `/shared/...` paths.
- Tested order for `command_run`. Copy the ids and parameter names exactly:
  1. `file.import` `{"paths":["/shared/in.mp4"]}` returns `items`, the item ids.
  2. `file.newSequence` `{"name":"Main","fromItem":ITEM_ID}` makes a sequence that already contains the clip, and opens it.
  3. `graphics.newText` `{"text":"Title","position":[200,900],"size":100,"time":0,"seconds":3}` adds a title.
  4. `file.saveAs` `{"path":"/shared/out.fcproj"}` saves the project.
  5. `file.exportMedia` `{"path":"/shared/out.mp4","format":"h264","range":"custom","startSeconds":0,"endSeconds":3,"wait":true}` exports. For the whole video use `"range":"entire"` without the seconds.
- For anything else, look the command up with `command_list` and a search word before running it. If a command fails, read its parameters there instead of guessing.
- Use H.264 or ProRes. HEVC is not available. Look at the result with `render_frame` before you say it is done.
