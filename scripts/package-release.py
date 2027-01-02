"""Package one verified publication for Pages and Release from the exact checkout."""
import argparse
import base64
import gzip
import hashlib
import json
import os
import re
import subprocess
import tempfile
from datetime import datetime
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
REPO = "ttomohisa/htmlapps-pdf-compare"
ASSETS = ("index.html", "index.self-extract.html", "dependency-manifest.json",
          "self-extract-manifest.json")
SITE_FILES = ASSETS + (".nojekyll",)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def block(html, id_):
    matches = list(re.finditer(rb'<script\b[^>]*\bid="' + id_ + rb'"[^>]*>(.*?)</script>', html, re.S))
    require(len(matches) == 1, f"Expected a single {id_.decode()} block")
    return matches[0]


def stable_metadata(manifest):
    # PowerShell can build on Windows or Linux, so package notices may differ
    # only in line endings and gzip headers/sizes. All other fields must match.
    cloned = json.loads(json.dumps(manifest))
    cloned.pop("generatedAtUtc")
    for field in ("sourceBytes", "compressedBytes"):
        cloned["assetBundle"].pop(field)
    cloned["app"]["licenseText"] = cloned["app"]["licenseText"].replace("\r\n", "\n")
    for dep in cloned["dependencies"]:
        for notice in dep["notices"]:
            notice["text"] = notice["text"].replace("\r\n", "\n")
    return cloned


def expanded_template(template, stamp, revision):
    # Replay the build's About expansion with this file's own manifest time.
    # A checked-in HTML file predates its commit. The CI build must link to it.
    command = r"""
        $ErrorActionPreference = 'Stop'
        [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
        [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
        $template = [Console]::In.ReadToEnd()
        $html = & ./scripts/expand-app-info.ps1 -Template $template -Timestamp $env:PDF_BUILD_STAMP -TrackedHtml:($env:PDF_TRACKED -eq '1')
        [Console]::Write($html)
    """
    expanded = subprocess.check_output(
        ["pwsh", "-NoProfile", "-NonInteractive", "-Command", command],
        input=template, cwd=ROOT,
        env={**os.environ, "PDF_BUILD_STAMP":stamp, "PDF_TRACKED":"0" if revision else "1"})
    require(expanded.count(f'data-revision="{revision}"'.encode()) == 1,
            "Expected the checked build revision in app information")
    return expanded


def checked(html, config, template, revision=""):
    shape = html
    payload = {}
    for name, token in [(b'embedded-assets', b'__EMBEDDED_ASSET_BUNDLE_GZIP_BASE64__'),
                        (b'build-manifest', b'__BUILD_MANIFEST_JSON__'),
                        (b'app-config', b'__APP_CONFIG_JSON__')]:
        match = block(shape, name)
        payload[name] = match[1].strip()
        shape = shape[:match.start(1)] + token + shape[match.end(1):]
    require(json.loads(payload[b'app-config']) == config, "Embedded app config differs")
    manifest = json.loads(payload[b'build-manifest'])
    stamp = manifest["generatedAtUtc"]
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{7}Z", stamp), "Invalid UTC build time")
    expected = expanded_template(template, stamp, revision)
    require(shape.replace(b"\r\n", b"\n") == expected.replace(b"\r\n", b"\n"),
            "Application source differs from the validated template")
    require(manifest["app"]["version"] == config["version"] and
            manifest["app"]["slug"] == config["slug"], "Release version or slug differs")
    compressed = base64.b64decode(payload[b'embedded-assets'], validate=True)
    raw = gzip.decompress(compressed)
    require(manifest["assetBundle"] == {"format":"gzip","encoding":"base64",
            "sourceBytes":len(raw),"compressedBytes":len(compressed)}, "Bundle size differs")
    return manifest, json.loads(raw)


def check_wrapper(html, wrapper, report):
    compressed = base64.b64decode(block(wrapper, b'self-extract-payload')[1], validate=True)
    require(wrapper.isascii() and gzip.decompress(compressed) == html, "Invalid self-extract payload")
    sizes = {"source":len(html), "compressedPayload":len(compressed), "output":len(wrapper)}
    for key, data in [("source", html), ("compressedPayload", compressed), ("output", wrapper)]:
        require(report[key]["sha256"] == sha(data) and report[key]["bytes"] == sizes[key],
                "Self-extract manifest mismatch: " + key)


def package(commit, validated, output):
    require(re.fullmatch(r"[a-f0-9]{40}", commit), "Pass an exact Git SHA")
    require(subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT).decode().strip() == commit,
            "Checkout does not match release SHA")

    def git_file(name):
        return subprocess.check_output(["git","show",f"{commit}:{name}"],cwd=ROOT)

    config = json.loads(git_file("app.config.json"))
    require(config["repository"] == {"owner":"ttomohisa","name":"htmlapps-pdf-compare"}, "Wrong repository")
    version = config["version"]
    require(re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", version), "Invalid release version")
    tag = "v" + version
    template = git_file("src/index.template.html")
    # The expander reads these files from disk. Compare them to the exact
    # commit before trusting its output, including each bundled license.
    settings = json.loads(git_file("src/app-info.json"))
    inputs = ["scripts/expand-app-info.ps1", "app.config.json", "src/app-info.json",
              "LICENSE", "THIRD_PARTY_NOTICES.md"]
    for entry in settings["bundled"]:
        path = entry["file"]
        require(re.fullmatch(r"licenses/[A-Za-z0-9_./-]+", path) and ".." not in path,
                "Invalid license path")
        inputs.append(path)
    for name in inputs:
        require((ROOT/name).read_bytes().replace(b"\r\n", b"\n") ==
                git_file(name).replace(b"\r\n", b"\n"), "Uncommitted About input: " + name)
    committed = git_file("pdf-compare.html")
    fresh, fresh_wrapper = ((validated / name).read_bytes() for name in ASSETS[:2])
    built, bundle = checked(committed, config, template)
    fresh_built, fresh_bundle = checked(fresh, config, template, commit)
    require(fresh_built == json.loads((validated / ASSETS[2]).read_bytes()), "Fresh dependency manifest differs")
    require(bundle == fresh_bundle and stable_metadata(built) == stable_metadata(fresh_built),
            "Tracked HTML uses different dependencies than the checked build")
    check_wrapper(fresh, fresh_wrapper, json.loads((validated / ASSETS[3]).read_bytes()))
    notes = "docs/releases/" + tag + ".md"
    text = git_file(notes).decode().replace("\r\n", "\n").strip()
    heading = f"# PDF Compare {tag}\n"
    require(text.startswith(heading) and text[len(heading):].strip(), "Wrong release notes")
    docs = ("README-FIRST.txt","README.md","README.ja.md","CHANGELOG.md","LICENSE",
            "CONTRIBUTING.md","THIRD_PARTY_NOTICES.md","SECURITY.md","APP_SPEC.md","VERIFY_OFFLINE.md",
            "assets/screenshot.png","assets/screenshot-en.png",
            "assets/comparison-before.pdf","assets/comparison-after.pdf",notes)
    entries = {name:git_file(name) for name in docs}
    for doc in ("README.md","README.ja.md"):
        for dest in re.findall(r"\]\(([^)]+)\)",entries[doc].decode()):
            if not dest.startswith(("https:","http:","#")):
                require(dest.partition("#")[0] in entries,"Missing ZIP link: " + dest)
    # Preserve the actual validated build time, exact revision and manifest bytes.
    # Pages and Release share these files; retry verification uses the retained
    # artifact, not a newly generated HTML from the same commit.
    require((validated / ".nojekyll").read_bytes() == b"", "Missing or nonempty .nojekyll")
    entries.update({"dist/" + name: (validated / name).read_bytes() for name in ASSETS})
    entries["RELEASE.json"] = json_bytes({"repository":REPO,"tag":tag,"commit":commit,"htmlSha256":sha(fresh)})
    require(all(entries.values()),"Empty release entry")
    output.mkdir(exist_ok=True,parents=True)
    prefix = "htmlapps-pdf-compare-" + tag
    files = [output/(prefix+suffix) for suffix in (".html",".self-extract.html",".zip")]
    checksums = output/"SHA256SUMS.txt"
    require(set(output.iterdir()) <= set(files+[checksums]),"Unexpected files in release output")
    files[0].write_bytes(fresh)
    files[1].write_bytes(fresh_wrapper)
    date = datetime.fromisoformat(fresh_built["generatedAtUtc"][:19]).timetuple()[:6]
    with ZipFile(files[2],"w") as archive:
        for name,content in entries.items():
            info = ZipInfo(name,date);info.create_system=3;info.external_attr=0o100644<<16
            archive.writestr(info,content,compress_type=ZIP_STORED)
    with ZipFile(files[2]) as archive:
        require(archive.namelist()==list(entries) and archive.testzip() is None and
                all(archive.read(name)==value for name,value in entries.items()),"ZIP failed verification")
    checksums.write_bytes("".join(f"{sha(file.read_bytes())}  {file.name}\n" for file in files).encode("ascii"))
    digest=sha(checksums.read_bytes())
    print(f"Verified {tag} from {commit}: {len(entries)} ZIP entries; SHA256SUMS.txt {digest}")
    return digest


def verify_package(commit, validated, output):
    require(set(path.name for path in validated.iterdir()) == set(SITE_FILES),
            "Expected exactly the verified flat site files")
    require(all(path.is_file() and not path.is_symlink() for path in validated.iterdir()),
            "Unexpected site file type")
    with tempfile.TemporaryDirectory(prefix="pdf-compare-package-") as directory:
        expected = Path(directory)
        digest = package(commit, validated, expected)
        require(set(path.name for path in output.iterdir()) == set(path.name for path in expected.iterdir()),
                "Unexpected release file names")
        require(all(path.is_file() and not path.is_symlink() and
                    path.read_bytes() == (expected / path.name).read_bytes() for path in output.iterdir()),
                "Artifact Release files differ from the validated site")
        return digest


if __name__ == "__main__":
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("--commit",required=True)
    args.add_argument("--validated",type=Path,default=ROOT/"dist")
    args.add_argument("--output",type=Path,default=ROOT/"dist"/"release")
    args.add_argument("--verify", action="store_true", help="Verify retained site and Release bytes without rewriting them")
    options = vars(args.parse_args())
    run = verify_package if options.pop("verify") else package
    digest = run(**options)
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf-8") as handle:
            print("digest="+digest,file=handle)
