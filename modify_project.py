from pbxproj import XcodeProject, PBXGenericObject
import sys
import uuid

project_path = 'topaz.xcodeproj/project.pbxproj'
project = XcodeProject.load(project_path)

def generate_pbx_uuid():
    return uuid.uuid4().hex[:24].upper()

def create_object(project, isa, options):
    obj_uuid = generate_pbx_uuid()
    obj = PBXGenericObject()
    data = options.copy()
    data['isa'] = isa
    obj._id = obj_uuid
    obj.parse(data)
    project.objects[obj_uuid] = obj
    return obj, obj_uuid

def add_file_reference_manually(project, path, parent_group):
    for f in project.objects.get_objects_in_section('PBXFileReference'):
        if f.path == path:
            return f, f.get_id()

    options = {
        'path': path,
        'sourceTree': '<group>'
    }
    if path.endswith('.swift'):
        options['lastKnownFileType'] = 'sourcecode.swift'
    elif path.endswith('.plist'):
        options['lastKnownFileType'] = 'text.plist.xml'
    elif path.endswith('.js'):
        options['lastKnownFileType'] = 'sourcecode.javascript'

    file_ref, file_ref_uuid = create_object(project, 'PBXFileReference', options)
    parent_group.add_child(file_ref_uuid)
    return file_ref, file_ref_uuid

# 1. Add Group
main_group = project.get_or_create_group('TopazExtension')

# 2. Add Files Manually
bridge_file, bridge_file_uuid = add_file_reference_manually(project, 'TopazExtension/ExtensionHandlerBridge.swift', main_group)
info_plist_file, info_plist_uuid = add_file_reference_manually(project, 'TopazExtension/Info.plist', main_group)

# 3. Create Target
target_name = "TopazExtension"
bundle_id = "com.juullabs.topaz.Extension"

debug_config_opts = {
    'name': 'Debug',
    'buildSettings': {
        'INFOPLIST_FILE': 'TopazExtension/Info.plist',
        'PRODUCT_BUNDLE_IDENTIFIER': bundle_id,
        'PRODUCT_NAME': '$(TARGET_NAME)',
        'SWIFT_VERSION': '5.0',
        'IPHONEOS_DEPLOYMENT_TARGET': '17.0',
        'MACOSX_DEPLOYMENT_TARGET': '14.0',
        'TARGETED_DEVICE_FAMILY': '1,2',
        'SKIP_INSTALL': 'YES',
        'CODE_SIGN_ENTITLEMENTS': '',
        'CODE_SIGN_STYLE': 'Automatic',
        'SDKROOT': 'macosx',
        'SUPPORTED_PLATFORMS': 'macosx',
        'WRAPPER_EXTENSION': 'appex',
    }
}
debug_config, debug_config_uuid = create_object(project, 'XCBuildConfiguration', debug_config_opts)

release_config_opts = {
    'name': 'Release',
    'buildSettings': {
        'INFOPLIST_FILE': 'TopazExtension/Info.plist',
        'PRODUCT_BUNDLE_IDENTIFIER': bundle_id,
        'PRODUCT_NAME': '$(TARGET_NAME)',
        'SWIFT_VERSION': '5.0',
        'IPHONEOS_DEPLOYMENT_TARGET': '17.0',
        'MACOSX_DEPLOYMENT_TARGET': '14.0',
        'TARGETED_DEVICE_FAMILY': '1,2',
        'SKIP_INSTALL': 'YES',
        'CODE_SIGN_ENTITLEMENTS': '',
        'CODE_SIGN_STYLE': 'Automatic',
        'SDKROOT': 'macosx',
        'SUPPORTED_PLATFORMS': 'macosx',
        'WRAPPER_EXTENSION': 'appex',
    }
}
release_config, release_config_uuid = create_object(project, 'XCBuildConfiguration', release_config_opts)

config_list_opts = {
    'buildConfigurations': [debug_config_uuid, release_config_uuid],
    'defaultConfigurationIsVisible': 0,
    'defaultConfigurationName': 'Release'
}
config_list, config_list_uuid = create_object(project, 'XCConfigurationList', config_list_opts)

phases = []
sources_phase, sources_phase_uuid = create_object(project, 'PBXSourcesBuildPhase', {'buildActionMask': 2147483647, 'files': [], 'runOnlyForDeploymentPostprocessing': 0})
phases.append(sources_phase_uuid)

frameworks_phase, frameworks_phase_uuid = create_object(project, 'PBXFrameworksBuildPhase', {'buildActionMask': 2147483647, 'files': [], 'runOnlyForDeploymentPostprocessing': 0})
phases.append(frameworks_phase_uuid)

resources_phase, resources_phase_uuid = create_object(project, 'PBXResourcesBuildPhase', {'buildActionMask': 2147483647, 'files': [], 'runOnlyForDeploymentPostprocessing': 0})
phases.append(resources_phase_uuid)

product_ref_opts = {
    'explicitFileType': 'wrapper.app-extension',
    'includeInIndex': 0,
    'path': 'TopazExtension.appex',
    'sourceTree': 'BUILT_PRODUCTS_DIR'
}
product_ref, product_ref_uuid = create_object(project, 'PBXFileReference', product_ref_opts)

products_group = project.get_groups_by_name('Products')[0]
products_group.add_child(product_ref_uuid)

target_opts = {
    'buildConfigurationList': config_list_uuid,
    'buildPhases': phases,
    'buildRules': [],
    'dependencies': [],
    'name': target_name,
    'productName': target_name,
    'productReference': product_ref_uuid,
    'productType': 'com.apple.product-type.app-extension',
    'packageProductDependencies': []
}
target, target_uuid = create_object(project, 'PBXNativeTarget', target_opts)

root_obj = project.objects[project.rootObject]
root_obj.targets.append(target_uuid)


# 4. Sources
options = {
    'fileRef': bridge_file_uuid
}
bf, bf_uuid = create_object(project, 'PBXBuildFile', options)
sources_phase.files.append(bf_uuid)

# Resources
polyfill_path = 'lib/Sources/WebView/Resources/Generated/BluetoothPolyfill.js'
polyfill_file, polyfill_uuid = add_file_reference_manually(project, polyfill_path, main_group)

options = {
    'fileRef': polyfill_uuid
}
bf, bf_uuid = create_object(project, 'PBXBuildFile', options)
resources_phase.files.append(bf_uuid)


# 5. Link Frameworks
options = {
    'productName': 'TopazExtension'
}
dep_obj, dep_uuid = create_object(project, 'XCSwiftPackageProductDependency', options)

options = {
    'productRef': dep_uuid
}
build_file, build_file_uuid = create_object(project, 'PBXBuildFile', options)
frameworks_phase.files.append(build_file_uuid)

target.packageProductDependencies.append(dep_uuid)


# 7. Add Dependency from Main App to Extension
main_target = project.get_target_by_name('topaz')

proxy_opts = {
    'containerPortal': project.rootObject,
    'proxyType': 1,
    'remoteGlobalIDString': target_uuid,
    'remoteInfo': target_name
}
proxy, proxy_uuid = create_object(project, 'PBXContainerItemProxy', proxy_opts)

dep_opts = {
    'target': target_uuid,
    'targetProxy': proxy_uuid
}
dep, dep_uuid = create_object(project, 'PBXTargetDependency', dep_opts)

main_target.dependencies.append(dep_uuid)


# 8. Embed Extension
embed_phase = None
for phase_id in main_target.buildPhases:
    phase = project.objects[phase_id]
    if phase.isa == 'PBXCopyFilesBuildPhase' and phase.dstSubfolderSpec == 13:
        embed_phase = phase
        break

if not embed_phase:
    options = {
        'buildActionMask': 2147483647,
        'dstPath': '',
        'dstSubfolderSpec': 13,
        'files': [],
        'name': 'Embed App Extensions',
        'runOnlyForDeploymentPostprocessing': 0
    }
    embed_phase, embed_phase_uuid = create_object(project, 'PBXCopyFilesBuildPhase', options)
    # Manually append UUID to buildPhases list, bypassing add_build_phase method which expects object with get_id()
    main_target.buildPhases.append(embed_phase_uuid)

options = {
    'fileRef': product_ref_uuid,
    'settings': { 'ATTRIBUTES': ['RemoveHeadersOnCopy'] }
}
embed_build_file, embed_build_file_uuid = create_object(project, 'PBXBuildFile', options)
embed_phase.files.append(embed_build_file_uuid)

project.save()
print("Project modified successfully.")
