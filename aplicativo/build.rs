// Grava no .exe: ícone, manifesto, propriedades do arquivo, servidor padrão, versão e a chave pública das atualizações.
fn main() {
    for k in ["MSN_SERVIDOR_PADRAO", "MSN_CERTIFICADO_PADRAO", "MSN_VERSAO", "MSN_CHAVE_N", "MSN_CHAVE_E"] {
        println!("cargo:rerun-if-env-changed={k}");
        println!("cargo:rustc-env={k}={}", std::env::var(k).unwrap_or_default());
    }
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") { return; }
    println!("cargo:rerun-if-changed=app.ico");
    println!("cargo:rerun-if-changed=app.manifest");
    let mut r = winresource::WindowsResource::new();
    r.set_icon("app.ico").set_manifest_file("app.manifest").set_language(0x0416);
    // Deixa claro que é um projeto independente: antivírus desconfiam de programa sem assinatura que "parece" ser de uma empresa grande.
    r.set("ProductName", "MSN 2026").set("FileDescription", "MSN 2026 - mensageiro portátil (projeto independente, sem vínculo com a Microsoft)");
    r.set("CompanyName", "Projeto independente MSN 2026 (não oficial)").set("LegalCopyright", "© 2026 Projeto independente MSN 2026. Sem vínculo com a Microsoft.");
    r.set("OriginalFilename", "MSN2026.exe").set("InternalName", "MSN2026");
    if let Ok(v) = std::env::var("MSN_VERSAO") { r.set("ProductVersion", &v); }
    r.compile().expect("recursos do .exe");
}
