#import "MicroMetroBridge.h"

#import "micro_metro.h"

static NSString *const MicroMetroBridgeErrorDomain = @"BobbyMicroMetro";

typedef NS_ENUM(NSInteger, MicroMetroBridgeErrorCode) {
  MicroMetroBridgeErrorNilResponse = 1,
  MicroMetroBridgeErrorInvalidUtf8 = 2,
  MicroMetroBridgeErrorInvalidJson = 3,
  MicroMetroBridgeErrorInvalidExternalModules = 4,
};

@implementation MicroMetroBridge

+ (nullable NSDictionary *)bundleProject:(NSString *)projectRoot
                                entryFile:(nullable NSString *)entryFile
                          externalModules:(nullable NSArray<NSString *> *)externalModules
                                    error:(NSError *_Nullable *_Nullable)error
{
  const char *root = [projectRoot UTF8String];
  const char *entry = entryFile != nil ? [entryFile UTF8String] : NULL;
  NSString *externalModulesJson = nil;

  if (externalModules != nil) {
    NSError *externalModulesError = nil;
    NSData *externalModulesData = [NSJSONSerialization dataWithJSONObject:externalModules
                                                                  options:0
                                                                    error:&externalModulesError];
    if (externalModulesData == nil) {
      if (error != NULL) {
        *error = externalModulesError ?: [NSError errorWithDomain:MicroMetroBridgeErrorDomain
                                                             code:MicroMetroBridgeErrorInvalidExternalModules
                                                         userInfo:@{
                                                           NSLocalizedDescriptionKey : @"externalModules could not be serialized"
                                                         }];
      }
      return nil;
    }

    externalModulesJson = [[NSString alloc] initWithData:externalModulesData encoding:NSUTF8StringEncoding];
  }

  const char *externals = externalModulesJson != nil ? [externalModulesJson UTF8String] : NULL;
  char *rawResponse = micro_metro_bundle_project_with_externals(root, entry, externals);

  if (rawResponse == NULL) {
    if (error != NULL) {
      *error = [NSError errorWithDomain:MicroMetroBridgeErrorDomain
                                   code:MicroMetroBridgeErrorNilResponse
                               userInfo:@{
                                 NSLocalizedDescriptionKey : @"micro_metro returned a null response"
                               }];
    }
    return nil;
  }

  NSString *responseText = [NSString stringWithUTF8String:rawResponse];
  micro_metro_string_free(rawResponse);

  if (responseText == nil) {
    if (error != NULL) {
      *error = [NSError errorWithDomain:MicroMetroBridgeErrorDomain
                                   code:MicroMetroBridgeErrorInvalidUtf8
                               userInfo:@{
                                 NSLocalizedDescriptionKey : @"micro_metro returned invalid UTF-8"
                               }];
    }
    return nil;
  }

  NSData *responseData = [responseText dataUsingEncoding:NSUTF8StringEncoding];
  NSError *jsonError = nil;
  id parsed = [NSJSONSerialization JSONObjectWithData:responseData options:0 error:&jsonError];

  if (![parsed isKindOfClass:[NSDictionary class]]) {
    if (error != NULL) {
      *error = jsonError ?: [NSError errorWithDomain:MicroMetroBridgeErrorDomain
                                               code:MicroMetroBridgeErrorInvalidJson
                                           userInfo:@{
                                             NSLocalizedDescriptionKey : @"micro_metro returned a non-object JSON response"
                                           }];
    }
    return nil;
  }

  return parsed;
}

@end
