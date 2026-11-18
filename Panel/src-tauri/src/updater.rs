use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_url: String,
    pub release_notes: String,
}

pub fn is_newer_version(latest: &str, current: &str) -> bool {
    let parse = |v: &str| -> Vec<u64> {
        v.trim_start_matches('v')
            .split('.')
            .map(|p| {
                p.chars()
                    .take_while(|c| c.is_ascii_digit())
                    .collect::<String>()
                    .parse::<u64>()
                    .unwrap_or(0)
            })
            .collect()
    };
    let l = parse(latest);
    let c = parse(current);
    for i in 0..l.len().max(c.len()) {
        let lv = l.get(i).copied().unwrap_or(0);
        let cv = c.get(i).copied().unwrap_or(0);
        if lv != cv {
            return lv > cv;
        }
    }
    false
}

fn check_update_sync() -> Result<UpdateCheckResult, String> {
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let api_url = "https://api.github.com/repos/kaecho/CS2-Skin-Forge/releases/latest";
    let resp = ureq::get(api_url)
        .set("User-Agent", "CS2-Skin-Forge/update-check")
        .timeout(std::time::Duration::from_secs(10))
        .call()
        .map_err(|e| format!("Failed to query GitHub API: {e}"))?;
    let json: serde_json::Value = resp
        .into_json()
        .map_err(|e| format!("Failed to parse API response: {e}"))?;
    let tag = json["tag_name"]
        .as_str()
        .ok_or_else(|| "Missing tag_name in release".to_string())?;
    let latest_version = tag.trim_start_matches('v').to_string();
    let release_url = json["html_url"]
        .as_str()
        .unwrap_or("https://github.com/kaecho/CS2-Skin-Forge/releases/latest")
        .to_string();
    let release_notes = json["body"].as_str().unwrap_or("").to_string();
    let update_available = is_newer_version(&latest_version, &current_version);

    Ok(UpdateCheckResult {
        current_version,
        latest_version,
        update_available,
        release_url,
        release_notes,
    })
}

#[tauri::command]
pub async fn check_update() -> Result<UpdateCheckResult, String> {
    tauri::async_runtime::spawn_blocking(check_update_sync)
        .await
        .map_err(|e| format!("Update check task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_strings_correctly() {
        assert!(is_newer_version("2.0.0", "1.8.4"));
        assert!(is_newer_version("v2.0.1", "2.0.0"));
        assert!(is_newer_version("1.10.0", "1.9.9"));
        assert!(!is_newer_version("2.0.0", "2.0.0"));
        assert!(!is_newer_version("1.8.4", "2.0.0"));
    }
}
