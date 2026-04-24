#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface MicroMetroBridge : NSObject

+ (nullable NSDictionary *)bundleProject:(NSString *)projectRoot
                                entryFile:(nullable NSString *)entryFile
                          externalModules:(nullable NSArray<NSString *> *)externalModules
                                    error:(NSError *_Nullable *_Nullable)error
    NS_SWIFT_NAME(bundleProject(_:entryFile:externalModules:));

@end

NS_ASSUME_NONNULL_END
