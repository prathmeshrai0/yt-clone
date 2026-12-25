import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken"


const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;

    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating access/refresh Token"
    );
  }
};

const registerUser = asyncHandler(async (req, res) => {
  // steps to register user
  // get details from frontend
  // validation
  // check if user already exits : username , email
  // check for images , check for avatar (basically check all required fields are present or not)
  // upload images to cloudinary , avatar checking is important because its mandatory
  // create user object then  create entry in db
  // check for response that user is created or not
  // get the response and remove hashed password and refresh token from it
  //  return response sucess / failure

  const { fullName, email, password, username } = req.body;

  if (
    [fullName, email, password, username].some((field) => field?.trim() === "")
  ) {
    throw new ApiError(400, "All fields are mandatory");
  }

  const existedUser = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (existedUser)
    throw new ApiError(409, "User with email/username already exists");

  const avatarLocalPath = req.files?.avatar[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path;

  if (!avatarLocalPath) throw new ApiError(400, "Avatar file is required");

  const avatar = await uploadOnCloudinary(avatarLocalPath);
  let coverImage = null;

  if (coverImageLocalPath)
    coverImage = await uploadOnCloudinary(coverImageLocalPath);

  if (!avatar) throw new ApiError(400, "Avatar file is required");

  const user = await User.create({
    fullName,
    avatar: avatar.url,
    coverImage: coverImage?.url || "",
    email,
    password,
    username: username.toLowerCase(),
  });
  const createdUser = await User.findById(user?._id).select(
    "-password -refreshToken"
  );

  if (!createdUser)
    throw new ApiError(500, "Something went wrong while registering the user");

  return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "User registered Successfully"));
});

const loginUser = asyncHandler(async (req, res) => {
  // steps for login user

  // get data req->body
  // check username/email is available or not
  // find user in db
  // password check
  // access and refresh token
  // send cookies
  // send final response

  const { email, username, password } = req.body;

  if (!(email || username))
    throw new ApiError(400, "Email or Username is required");

  const user = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (!user) throw new ApiError(404, "User does not exists");

  const isPasswordValid = await user.isPasswordCorrect(password);

  if (!isPasswordValid) throw new ApiError(401, "Invalid user credentials");

  const { accessToken, refreshToken } =
    await generateAccessAndRefreshTokens(user?._id);

  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(new ApiResponse(200, {
      user: loggedInUser, accessToken, refreshToken
    },
      "User logged In Successfully"
    ))
});

const logoutUser = asyncHandler(async (req, res) => {

  await User.findByIdAndUpdate(
    req?.user?._id,
    {
      $set: {
        refreshToken: undefined
      }
    }
  )

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res.status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged Out Successfully"))

})

const refreshAccessToken = asyncHandler(async (req, res) => {

  const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!incomingRefreshToken) throw new ApiError(401, "Unauthorized Request");



  const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);

  const user = await User.findById(decodedToken?._id);

  if (!user) throw new ApiError(401, "Invalid Refresh Token");

  if (incomingRefreshToken !== user?.refreshToken) throw new ApiError(401, "Refresh Token expired or used")

  const options = {
    httpOnly: true,
    secure: true,
  };

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user?._id);

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(new ApiResponse(200, { accessToken, refreshToken }, "Access Token Refreshed"))


})

const changeUserPassword = asyncHandler(async (req, res) => {
  // pre requisite - User needed to be logged in to change its password 


  // get the user from req.user which is configuired with middleware
  // get the  password prev and curr from user 
  // then compare its password with prev
  // update the password with current one 
  // send response 

  const user = await User.findById(req?.user?._id);

  const { oldPassword, newPassword } = req.body;


  if (!oldPassword || !newPassword) throw new ApiError(400, "Password is Required")

  const isValidPassword = await user.isPasswordCorrect(oldPassword);

  if (!isValidPassword) throw new ApiError(401, "Password is incorrct");


  user.password = newPassword;


  await user.save({ validateBeforeSave: false });



  return res.status(200)
    .json(new ApiResponse(200, {}, "Password updated Successfully"));

})

const getCurrentUser = asyncHandler(async (req, res) => {

  return res.status(200)
    .json(new ApiResponse(200, req.user, "current user fetched successfully"));

})

const updateAccountDetails = asyncHandler(async (req, res) => {
  const { email, fullName } = req.body;
  if (!(email || fullName)) throw new ApiError(400, "All fields are mandatory");

  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        email,
        fullName
      }
    },
    { new: true }
  ).select("-password -refreshToken")

  return res.
    status(200).
    json(new ApiResponse(200, user, "Updated Account Details Successfully"))

})

const updateUserAvatar = asyncHandler(async (req, res) => {

  const avatarLocalPath = req.file?.path;
  if (!avatarLocalPath) throw new ApiError(400, "Avatar file is required");

  const avatar = await uploadOnCloudinary(avatarLocalPath);
  if (!avatar) throw new ApiError(400, "Error while uploading Avatar");

  const user = User.findByIdAndUpdate(
    req.user._id,
    {
      $set : {avatar : avatar.url}
    },
    {new : true}
  ).select("-password -refreshToken")

  return res.status(200).
  json(new ApiResponse(200,user,"Avatar updated Sucessfully"))
})

const updateUserCoverImage = asyncHandler(async (req, res) => {

  const coverImageLocalPath = req.file?.path;
  if (!coverImageLocalPath) throw new ApiError(400, "cover Image file is required");

  const coverImage = await uploadOnCloudinary(coverImageLocalPath);
  if (!coverImage) throw new ApiError(400, "Error while uploading cover Image");

  const user = User.findByIdAndUpdate(
    req.user._id,
    {
      $set : {coverImage : coverImage.url}
    },
    {new : true}
  ).select("-password -refreshToken")

  return res.status(200).
  json(new ApiResponse(200,user,"cover Image updated Sucessfully"))
})

export { registerUser, loginUser, logoutUser, refreshAccessToken, changeUserPassword, getCurrentUser, updateAccountDetails,updateUserAvatar,updateUserCoverImage };
