fn main() {
    // Ensure PlayerSkinMod.dll exists so include_bytes! compiles.
    // In CI the real DLL is built by dotnet before cargo; this is a no-op there.
    let dll = "../../addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.dll";
    if !std::path::Path::new(dll).exists() {
        std::fs::write(dll, []).ok();
    }
    // Ensure the Vite output directory exists: tauri::generate_context!() reads
    // build.frontendDist (../dist) at compile time, so cargo test / cargo check on
    // a clean checkout would otherwise panic with `proc macro panicked: The
    // frontendDist configuration is set to "../dist" but this path doesn't exist`.
    // `tauri build` runs `npm run build` (beforeBuildCommand) and replaces the
    // placeholder with the real bundle; local dev builds are unaffected.
    let dist = "../dist";
    if !std::path::Path::new(dist).exists() {
        std::fs::create_dir_all(dist).ok();
    }
    tauri_build::build()
}
