## Windows och itch.io

Källan till 2.0.53 är 14a5ef3b2ca8835cf359e1bf63f5ac0e0e508c61. Testfixen 7c1f520 ändrar bara hur katalogen för översättningar hittas på Windows. Alla 150 testfiler gick igenom i tre grupper med 353, 467 och 341 tester. Typkontrollen gick igenom.

Bygg från en ren arbetskopia med LF. I PowerShell kan inte tilldelningen i npm-skriptet för desktop köras direkt. Använd separata mappar för varje utgåva. Kör från projektroten.

```powershell
npm.cmd ci
if ($LASTEXITCODE) { throw 'npm ci' }
& .\node_modules\.bin\tsc.cmd --noEmit
if ($LASTEXITCODE) { throw 'tsc' }
foreach ($edition in 'desktop','demo','web') {
  $env:VITE_EDITION = $edition
  & .\node_modules\.bin\vite.cmd build
  if ($LASTEXITCODE) { throw $edition }
}
Remove-Item Env:VITE_EDITION
cargo build --manifest-path src-tauri/Cargo.toml --release --locked --features tauri/custom-protocol
if ($LASTEXITCODE) { throw 'cargo' }
```

Utan `tauri/custom-protocol` skapades ett tomt skal på runt 8 MB som förväntar sig en lokal utvecklingsserver. Windows-kanalen ska ha `Abyssal Slime.exe` från `src-tauri/target/release/abyssal-slime-overdrive.exe` och den signerade x64-versionen av `WebView2Loader.dll` från låst webview2-com-sys. Prova fristående med separat WEBVIEW2_USER_DATA_FOLDER. Windows filversion 2.0.0 är skalets version. Kontrollera byggstämpeln i spelet.

- Fullversionen använder `timmietooth/abyssal-slime:windows`. Före uppdateringen var bygget 3022946. Äldre manuella nedladdningar ska inte bytas ut av misstag.
- Endast `dist-demo` går till `timmietooth/abyssal-slime-demo:ny-html5`. Före uppdateringen var bygget 3022941. Kontrollera 500 m, uppackat filantal under 1 000, att senare röstklipp saknas och att spelet körs i webbläsaren.
- Android 2.0.51 är dolt. Ändra inte synligheten.
- Hämta föregående paket med Butler före byte. Använd push-preview på rätt kanal. Jämför filinnehållet också, eftersom filrättigheter kan skilja mellan systemen. Kontrollera aktivt bygge och spelets start efter byte. Vid problem återställ föregående kontrollerade paket på samma kanal.
- För webben ska sidans noindex och gamla resurser finnas kvar. Jämför levererade filer med bygget och kontrollera att en öppen flik kan uppdateras säkert. Publicera ändringslogg samt separata spelarnyheter på båda itch-sidorna.

## Speltest och fortsättning

Demorecensionen från 31 december berömde respons, bild och ljud, upplevde vissa träffytor som lite för hårda och efterfrågade fler banor. Den anger ingen spelversion eller specifik träffyta. Börja med reproducerbara kantträffar och synliga kollisionsytor.

Håll prototyperna för bossentréer och kontroller separata tills de har granskats. Prova dörrar med aktivt uppåttryck, köp med val och bekräftelse och glidning över kanter under halvt spakutslag. Fortsätt med uppdrag knutna till handlingen, varierade minispel, fler sidovägar och successiva upplåsningar. Spelbalans och sparfiler behöver egna prov för artefaktbyte, fler delar, två vapen och en andra chans sent i spelet.
