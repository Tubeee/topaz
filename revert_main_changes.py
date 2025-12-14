from pbxproj import XcodeProject, PBXGenericObject
import sys

project_path = 'topaz.xcodeproj/project.pbxproj'
project = XcodeProject.load(project_path)

main_target = project.get_target_by_name('topaz')
ext_target = project.get_target_by_name('TopazExtension')

if not ext_target:
    print("Extension target not found!")
    sys.exit(1)

# 1. Remove Dependency
# Check dependencies of main_target
deps_to_remove = []
for dep_id in main_target.dependencies:
    dep = project.objects[dep_id]
    if dep.isa == 'PBXTargetDependency':
        if dep.target == ext_target.get_id():
            deps_to_remove.append(dep_id)
        # Also check remoteGlobalIDString in proxy
        proxy = project.objects[dep.targetProxy]
        if proxy.remoteGlobalIDString == ext_target.get_id():
            if dep_id not in deps_to_remove:
                deps_to_remove.append(dep_id)

for dep_id in deps_to_remove:
    # Remove from main_target
    main_target.dependencies.remove(dep_id)
    # Remove objects from project
    del project.objects[dep_id]
    # Proxy is also orphaned, remove it?
    # Ideally yes, but pbxproj doesn't auto-gc.
    # It's fine for now or we can try to find proxy ID and delete.


# 2. Remove Embed Phase File
# Find the Copy Files phase for extensions
embed_phase = None
for phase_id in main_target.buildPhases:
    phase = project.objects[phase_id]
    if phase.isa == 'PBXCopyFilesBuildPhase' and phase.dstSubfolderSpec == 13:
        embed_phase = phase
        break

if embed_phase:
    # Find the build file referencing the extension product
    files_to_remove = []
    ext_product_ref_id = ext_target.productReference

    for build_file_id in embed_phase.files:
        build_file = project.objects[build_file_id]
        if build_file.fileRef == ext_product_ref_id:
            files_to_remove.append(build_file_id)

    for bf_id in files_to_remove:
        embed_phase.files.remove(bf_id)
        del project.objects[bf_id]

project.save()
print("Removed dependency and embedding from main target.")
