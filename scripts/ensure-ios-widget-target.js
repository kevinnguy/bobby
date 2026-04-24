#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const xcode = require('xcode');

const targetName = 'BobbyGeneratedAppWidget';
const bundleIdentifier = 'com.anonymous.bobby.GeneratedAppWidget';
const widgetSourcePath = '../widgets/ios/BobbyGeneratedAppWidget/BobbyGeneratedAppWidget.swift';
const widgetInfoPlist = '../widgets/ios/BobbyGeneratedAppWidget/Info.plist';

function unquote(value) {
  return typeof value === 'string' ? value.replace(/^"(.*)"$/, '$1') : value;
}

function findTargetUuid(project, name) {
  const targets = project.pbxNativeTargetSection();
  for (const [uuid, target] of Object.entries(targets)) {
    if (uuid.endsWith('_comment')) {
      continue;
    }
    if (unquote(target.name) === name) {
      return uuid;
    }
  }
  return null;
}

function ensureTarget(project) {
  const existingTargetUuid = findTargetUuid(project, targetName);
  if (existingTargetUuid) {
    return existingTargetUuid;
  }

  const target = project.addTarget(
    targetName,
    'app_extension',
    targetName,
    bundleIdentifier
  );
  const targetUuid = target.uuid;

  project.addBuildPhase(
    [widgetSourcePath],
    'PBXSourcesBuildPhase',
    'Sources',
    targetUuid
  );
  project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', targetUuid);
  project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', targetUuid);

  return targetUuid;
}

function buildConfigurationsForTarget(project, targetUuid) {
  const target = project.pbxNativeTargetSection()[targetUuid];
  const configurationList = project.pbxXCConfigurationList()[target.buildConfigurationList];
  return configurationList.buildConfigurations.map(
    (configuration) => project.pbxXCBuildConfigurationSection()[configuration.value]
  );
}

function updateBuildSettings(project, targetUuid) {
  for (const configuration of buildConfigurationsForTarget(project, targetUuid)) {
    configuration.buildSettings = {
      ...configuration.buildSettings,
      APPLICATION_EXTENSION_API_ONLY: 'YES',
      CODE_SIGN_STYLE: 'Automatic',
      CURRENT_PROJECT_VERSION: 1,
      GENERATE_INFOPLIST_FILE: 'NO',
      INFOPLIST_FILE: widgetInfoPlist,
      IPHONEOS_DEPLOYMENT_TARGET: 17.0,
      LD_RUNPATH_SEARCH_PATHS:
        '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
      MARKETING_VERSION: '1.0.0',
      PRODUCT_BUNDLE_IDENTIFIER: bundleIdentifier,
      PRODUCT_NAME: '"$(TARGET_NAME)"',
      SKIP_INSTALL: 'YES',
      SWIFT_VERSION: 5.0,
      TARGETED_DEVICE_FAMILY: '"1,2"',
    };
  }
}

function updateTargetAttributes(project, targetUuid) {
  const firstProject = project.getFirstProject().firstProject;
  firstProject.attributes.TargetAttributes =
    firstProject.attributes.TargetAttributes || {};
  firstProject.attributes.TargetAttributes[targetUuid] =
    firstProject.attributes.TargetAttributes[targetUuid] || {};
  firstProject.attributes.TargetAttributes[targetUuid].CreatedOnToolsVersion = 17.0;
  firstProject.attributes.TargetAttributes[targetUuid].LastSwiftMigration = 1700;
}

function cleanUndefinedValues(value) {
  if (Array.isArray(value)) {
    value.forEach(cleanUndefinedValues);
    return;
  }

  if (value == null || typeof value !== 'object') {
    return;
  }

  for (const key of Object.keys(value)) {
    if (value[key] === undefined || value[key] === 'undefined') {
      delete value[key];
    } else {
      cleanUndefinedValues(value[key]);
    }
  }
}

function ensureIosWidgetTarget(repoRoot = path.resolve(__dirname, '..')) {
  const projectPath = path.join(repoRoot, 'ios', 'bobby.xcodeproj', 'project.pbxproj');

  if (!fs.existsSync(projectPath)) {
    throw new Error(`Missing iOS project at ${projectPath}. Run Expo prebuild before this script.`);
  }

  const project = xcode.project(projectPath);
  project.parseSync();

  const targetUuid = ensureTarget(project);
  updateBuildSettings(project, targetUuid);
  updateTargetAttributes(project, targetUuid);
  cleanUndefinedValues(project.hash);

  fs.writeFileSync(projectPath, project.writeSync());
  return targetName;
}

module.exports = { ensureIosWidgetTarget };

if (require.main === module) {
  const ensuredTargetName = ensureIosWidgetTarget();
  console.log(`Ensured ${ensuredTargetName} target in ios/bobby.xcodeproj`);
}
