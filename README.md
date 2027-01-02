# 2008: Ghosts of the Wanni

A 3D stealth-action game that runs in the browser. Open `index.html` in Chrome or Edge. It is one self-contained file and needs no internet.

A work of fiction: the people, units and events are invented.

## Controls

| Input | Action |
|---|---|
| WASD, mouse, Shift | Move, look, sprint |
| Alt (hold), Caps Lock (toggle) | Walk slowly and quietly |
| Space | Jump, vault |
| C (tap / hold), Z | Crouch / prone |
| Left / right mouse | Fire / aim (scope on the sniper rifle) |
| 1-4, wheel | Change weapon |
| R, G, T or X | Reload, throw, switch frag and smoke |
| E | Use, disarm, silent takedown |
| M | Map, mission log, fast travel |
| L | Golden hour: daytime / always / off |
| Esc | Pause |

Touch controls appear on phones and tablets. Push the stick past its edge to sprint. The game asks for full screen and landscape when a mission starts, and it also works in portrait.

<<<<<<< HEAD
## Animations

Walking, setting off into a run, reloading and grenade throwing use Mixamo clips, baked into `src/anim-data.js`. To re-bake after changing a clip, put `Walking.fbx`, `Idle_To_Running.fbx`, `Reloading.fbx` and `Grenade_Throw.fbx` in one folder, run `node tools/bake-anim.mjs <folder>`, then `node build.mjs`. The FBX files are not needed to play or build.

=======
>>>>>>> 3a393176b48f854f3a648f923c02c483504a35ab
## Graphics settings

Phones and tablets get a suitable setting automatically; computers start on High. Change it under Graphics in the menu.

| Feature | Mobile | Low | Medium | High |
|---|---|---|---|---|
| Colour grading, emissive bloom, PBR textures | yes | yes | yes | yes |
| Planar reflections | no | water | water | water and puddles |
| Volumetric fog | simple height fog | 8 steps | 14 steps | 24 steps |
| Motion blur | no | light | yes | yes |
| Boulders, logs, ferns and other extra geometry | no | yes | yes | yes, denser |

If the frame rate drops, the game lowers its resolution first, then turns off fog, reflections, motion blur and ambient occlusion in that order. Resolution comes back when there is room. Motion blur can also be turned off in the menu.

## Sinhala voice files

Recorded clips are in `public/assets/aistudio`; keep the `public` folder beside `index.html`. To replace them, put MP3 files in a `vo` folder beside `index.html`, named by the ids below, and set `GHOSTS_VO.files = true`, or call `GHOSTS_VO.register(id, url)`. Without them the game uses an installed Sinhala system voice if there is one. Subtitles always show.

| File | Speaker | Sinhala | English |
|---|---|---|---|
| c1a.mp3 | Base | හොල්මන් එක, කුණාටුව තදයි. ආපසු හැරෙන්න! | Ghost One, the storm is too strong. Turn back! |
| c1b.mp3 | Sahan | වෙඩි වැදුණා! වල්ගය ගියා! අල්ලගන්න! | We're hit! The tail's gone! Hold on! |
| c1c.mp3 | Sahan | මම... තාම පණ පිටින්. අනිත් අය කෝ? | I'm... still alive. Where are the others? |
| c1d.mp3 | Sahan | රේඩියෝව වැඩ නෑ. පිස්තෝලයයි පිහියයි විතරයි ඉතුරු. | Radio is dead. Only the pistol and the knife are left. |
| c1e.mp3 | Sahan | මේ වන්නිය. මෙතන හොල්මනක් වගේ ඉන්න ඕන. | This is the Wanni. Out here, I have to be a ghost. |
| m1a.mp3 | Sahan | උස තණකොළ ඇතුළෙන් යන්න ඕන. පහත් වෙලා, හෙමින්. | Go through the tall grass. Stay low, move slow. |
| m1b.mp3 | Sahan | උගුල් කම්බි. පරිස්සමෙන් ගලවන්න ඕන. | Tripwires. I need to disarm them carefully. |
| m1c.mp3 | Sahan | අපේ රහස් ගබඩාව ළඟම තියෙනවා. | Our hidden cache is close now. |
| m1d.mp3 | Base | හොල්මන් එක! ඔයා ජීවතුන් අතරද? අහන්න ලැබීම සතුටක්. | Ghost One! You're alive? Good to hear your voice. |
| m1e.mp3 | Base | පරණ කඳවුරේ සිතියම් තොරතුරු තියෙනවා. ඒක ගන්න. | There is map intel at the old outpost. Get it. |
| m2a.mp3 | Base | මුර කුළුණු දෙකේ ස්නයිපර්ලා ඉන්නවා. ආලෝකයෙන් ඈත් වෙලා ඉන්න. | Snipers in both watchtowers. Keep out of the light. |
| m2b.mp3 | Sahan | ජෙනරේටරය නැවැත්තුවා. දැන් මුළු කඳවුරම අඳුරුයි. | Generator is off. The whole camp is dark now. |
| m2c.mp3 | Sahan | කුළුණු දෙකම නිහඬයි. | Both towers are quiet. |
| m2d.mp3 | Sahan | සිතියම හම්බුණා. සංකේත භාෂාවෙන් ලියලා තියෙන්නේ. | I have the map. It is written in code. |
| m2e.mp3 | Base | හොඳ වැඩක්. දැන් එතනින් ඉවත් වෙන්න. | Good work. Now get out of there. |
| m3a.mp3 | Base | සන්නිවේදන කුළුණු තුනක් තියෙනවා. ඒවා නැති කළොත් සතුරා බිහිරි වෙනවා. | Three relay masts. Destroy them and the enemy goes deaf. |
| m3b.mp3 | Sahan | පුපුරන ද්‍රව්‍ය සවි කළා. ඈත් වෙන්න! | Charge is set. Get clear! |
| m3c.mp3 | Base | එකක් ඉවරයි. ඉතිරි ඒවාට යන්න. | One down. Move to the others. |
| m3d.mp3 | Base | ඔවුන්ගේ රේඩියෝ ජාලය සම්පූර්ණයෙන්ම නිහඬයි! | Their radio network is completely silent! |
| m4a.mp3 | Base | අද රෑ සැපයුම් රථ පෙළක් මඩ පාරෙන් එනවා. පහර දෙන්න ලෑස්ති වෙන්න. | A supply convoy uses the mud track tonight. Prepare an ambush. |
| m4b.mp3 | Sahan | බෝම්බ දෙකම පාරේ හැංගුවා. දැන් බලන් ඉන්නවා. | Both charges are hidden in the road. Now we wait. |
| m4c.mp3 | Sahan | එන්ජින් සද්ද ඇහෙනවා. එනවා... | I hear engines. They are coming... |
| m4d.mp3 | Sahan | රථ පෙළ ඉවරයි. බෙහෙත් සහ උණ්ඩ ගන්න ඕන. | The convoy is finished. Take the medicine and ammunition. |
| m4e.mp3 | Base | විශිෂ්ටයි. තව දෙයක්... ඔයාගේ කණ්ඩායමේ අය ජීවතුන් අතර. | Excellent. One more thing... some of your squad are alive. |
| m5a.mp3 | Base | සිරකරුවෝ තුන්දෙනෙක් බංකරය ඇතුළේ. කුඹුරු බැමි හරහා යන්න. | Three captives inside the bunker. Cross by the paddy bunds. |
| m5b.mp3 | Hostage | සහන්? අපි හිතුවේ ඔයා මැරිලා කියලා! | Sahan? We thought you were dead! |
| m5c.mp3 | Sahan | කතා කරන්න වෙලාවක් නෑ. බිම දිගාවෙලා ඉන්න, උන් එනවා! | No time to talk. Stay down, they are coming! |
| m5d.mp3 | Base | හෙලිකොප්ටරය විනාඩි කිහිපයකින්. තැන රැකගන්න! | Helicopter in a few minutes. Hold that position! |
| m5e.mp3 | Hostage | එන්න අපිත් එක්ක, සහන්. ඇති දැන්. | Come with us, Sahan. It is enough. |
| m5f.mp3 | Sahan | තව නෑ. මේක ඉවර කරන්න ඕන කෙනෙක් ඉන්නවා. | Not yet. Someone has to end this. |
| m6a.mp3 | Base | කඩොලාන අතරේ මෝටාර් තුනක් තියෙනවා. එක තැනක ඉන්න එපා! | Three mortars in the mangroves. Do not stay in one place! |
| m6b.mp3 | Sahan | එකක් නිහඬයි. | One is silent. |
| m6c.mp3 | Base | මෝටාර් ඉවරයි. දැන් අවසන් බංකර් වළල්ල බිඳින්න. | Mortars are finished. Now break the final bunker line. |
| m6d.mp3 | Sahan | ඊළඟට කලපුව. නන්දිකඩාල්. | Next is the lagoon. Nandikadal. |
| m7a.mp3 | Commander | මේ වැස්ස මැද්දෙන් එකම එක මිනිහෙක් ආවද? | One man came through all this rain? |
| m7b.mp3 | Commander | එහෙනම් එන්න, හොල්මනේ. මේ කලපුව ළඟ අපි බලමු. | Then come, ghost. We will settle it by this lagoon. |
| m7c.mp3 | Sahan | මේක අවසානය. | This is the end. |
| m7p1.mp3 | Commander | වට කරන්න! උට ඉඩ දෙන්න එපා! | Surround them! Give no ground! |
| m7p2.mp3 | Commander | තව හිටගෙන ඉන්න පුළුවන් අය, මා ළඟට! | Anyone who can still stand, to me! |
| e1.mp3 | Sahan | මූලස්ථානය... හොල්මන් එක. ඉවරයි. | Base... this is Ghost One. It is over. |
| e2.mp3 | Base | ...ඇහුණා, හොල්මන් එක. ගෙදර එන්න. | ...Copy, Ghost One. Come home. |
| e3.mp3 | Sahan | වැස්ස නැවතුණා. | The rain has stopped. |
| e4.mp3 | Sahan | දිනුවා කියලා හිතෙන්නේ නෑ. නිහඬයි විතරයි. | It does not feel like winning. It only feels quiet. |
| e5.mp3 | Sahan | මේ කලපුවේ නම් අහන හැමෝටම, සාමය ලැබේවා. | To everyone whose name this lagoon remembers: peace. |
| d1.mp3 | Base | හොල්මන් එක? පිළිතුරු දෙන්න! | Ghost One? Respond! |
| cp.mp3 | Sahan | මුරපොළ හිස්. මේ පාර දැන් අපේ. | Checkpoint clear. This road is ours now. |
| of.mp3 | Base | ඉලක්කය තහවුරුයි. ගිවිසුම සම්පූර්ණයි. | Target confirmed. Contract complete. |

## Build

`npm install`, then `node build.mjs` writes `index.html`. Add `--dev` for an unminified build. `tools/bot.js` and `tools/go.js` are play-through test helpers, and `tools/shot.mjs` runs them in headless Edge and saves screenshots. `ref/` holds the reference repositories and is not needed to play or build, except by `tools/bake-human.mjs`.

## Licences

three.js (MIT), ez-tree (MIT), MakeHuman base mesh (CC0). The siripada repository has no licence, so none of its code or assets is used.
