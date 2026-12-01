# CloudPOS SDK (WizarPOS)

`maven/com/wizarpos/cloudpossdk/1.8.4.18/` is the official CloudPOS SDK AAR from WizarPOS,
published without a Maven coordinate, so it lives here as a local Maven repository.

- Source: https://smartpossdk.gitbook.io/cloudpossdk/cloudpos-sdk/cloudpos-sdk-aar
- File: `https://ftp.wizarpos.com/device/java/cloudpossdkV1.8.4.18_Standard.aar` (2026-11-11)
- SHA-256: `63f9cd819b4d32bd6de6bf703b4f8938fd0d5a6f575cd06bd1f93ad319451fbe`
- ABIs: `armeabi-v7a`, `arm64-v8a`

To upgrade: download the new `_Standard.aar`, copy it to
`maven/com/wizarpos/cloudpossdk/<version>/cloudpossdk-<version>.aar`, create the matching `.pom`
and change `CLOUDPOS_SDK_VERSION` in `../build.gradle`.
