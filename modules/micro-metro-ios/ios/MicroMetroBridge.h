#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface MicroMetroBridge : NSObject

+ (nullable NSDictionary *)bundleProject:(NSString *)projectRoot
                                entryFile:(nullable NSString *)entryFile
                                    error:(NSError *_Nullable *_Nullable)error
    NS_SWIFT_NAME(bundleProject(_:entryFile:));

@end

NS_ASSUME_NONNULL_END
